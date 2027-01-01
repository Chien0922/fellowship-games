import { sessionLog } from '../src/recap.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createParty, advance, seal, reveal, screen, hostDraft, openChoices, receive, pause,
  retryPaint, shortenPaint, relayComplete, startHandoff, eligible, addLatePlayer,
} from '../src/engine.js'
import { encodeRoom, decodeRoom } from '../src/room.js'
import { timeline } from '../src/conductor.js'
import { board, mobile } from '../src/views.js'

const image = [[[2,9],[20,30],[40,50]]]
const open = g => { while (g.brief) assert.ok(openChoices(g)) }
const send = (g,id,value,uid='s'+g.seq) => receive(g,id,{type:'submit',seq:g.seq,value,uid})
const spread = counts => Math.max(...counts)-Math.min(...counts)
function next(g,k=5) {
  open(g)
  if (g.phase==='play') {
    assert.ok(seal(g))
    assert.ok(reveal(g))
  }
  assert.ok(advance(g,k))
  open(g)
}
function draft(men=11,k=5) {
  const players = Array.from({length:22},(_,i)=>({name:'P'+i,gender:(i%2?0:11)+Math.floor(i/2)<men?'m':'f',online:true}))
  const g=createParty(players,[],()=>0)
  while (g.r.kind!=='rank') next(g,k)
  // Break captain ties deterministically.
  g.players.forEach(p=>p.score=p.id)
  next(g,k)
  return g
}
function completeDraft(g) {
  for (let i=0;g.r.kind==='draft';i++) {
    assert.ok(i<22)
    const host=screen(g)
    if (host.hostPick) assert.ok(hostDraft(g,host.hostCandidates[0]))
    else {
      const p=g.players.find(p=>eligible(g,p))
      assert.equal(send(g,p.id,screen(g,p.id).legal[0]),null)
    }
    next(g)
  }
  assert.equal(g.r.kind,'teams')
}
function beforePainting() {
  const g=draft()
  completeDraft(g)
  while (g.plan[g.pos+1]?.kind!=='relay') next(g)
  return g
}
function draw(g,except) {
  if (g.r.leg) g.deadline=g.duration-6500
  for (const p of g.players) if (p.team!==except && eligible(g,p)) {
    assert.equal(send(g,p.id,image),null)
  }
}
function restore(g) {
  const raw=encodeRoom({game:g,players:g.players,code:'ABCDEF',token:'test',revision:1,
    seats:new Map(g.players.map(p=>[p,String(p.id)])),extra:[]})
  const game=decodeRoom(raw,()=>0).game
  for (const p of game.players) p.online=true
  assert.ok(pause(game))
  return game
}

test('22 席四、五隊各 23 種男女組合，選秀後名冊及男女差距均至多一人',()=>{
  for(const k of [4,5]) for(let men=0;men<=22;men++) {
    const g=draft(men,k)
    completeDraft(g)
    assert.equal(new Set(g.teams.flatMap(t=>t.ids)).size,22)
    if(k===5) assert.deepEqual(g.teams.map(t=>t.ids.length).sort(),[4,4,4,5,5])
    for (const gender of ['m','f']) assert.ok(spread(g.teams.map(t=>t.ids.filter(i=>g.players[i].gender===gender).length))<=1)
  }
})

test('22 席隊長與候選離線，主持與隊友先後代選。保留原席、調整在線人數、回座不新增席位',()=>{
  const g=draft()
  g.players[0].online=g.players[21].online=false
  assert.ok(screen(g).hostPick)
  assert.ok(!screen(g).hostCandidates.includes(21))
  assert.ok(!hostDraft(g,21))
  assert.ok(seal(g))
  assert.equal(g.phase,'play')
  assert.equal(g.answers.size,0)
  assert.ok(hostDraft(g,5))
  assert.equal(hostDraft(g,6),false)
  next(g)
  const acting=screen(g,1)
  assert.ok(!acting.legal.includes(21))
  assert.match(mobile(acting,false,{selection:[]}),/待回座/)
  assert.equal(send(g,1,21,'invalid'),'INVALID')
  while (g.turn<9) nextPick(g)
  assert.equal(screen(g).deputy,'P5')
  assert.match(board(screen(g)),/隊長待回座/)
  while (g.r.pick.free.length>1) nextPick(g)
  function nextPick(g) {
    const p=g.players.find(p=>eligible(g,p))
    assert.equal(send(g,p.id,screen(g,p.id).legal[0]),null)
    next(g)
  }
  assert.deepEqual(screen(g).hostCandidates,[21])
  assert.ok(seal(g))
  assert.equal(g.phase,'play')
  assert.ok(hostDraft(g,21))
  next(g)
  assert.deepEqual(screen(g).teams.map(t=>t.online),[4,4,4,4,4])
  assert.equal(screen(g).moved,1)
  assert.match(board(screen(g)),/在線 4\/5 · 可接棒 4 · 待回座 1/)
  const ids=g.teams.map(t=>[...t.ids])
  g.players[0].online=g.players[21].online=true
  assert.equal(addLatePlayer(g,{name:'another'}),'LOCKED')
  assert.equal(g.players.length,22)
  next(g)
  assert.deepEqual(g.teams.map(t=>t.ids),ids)
})

test('已選同隊的兩人斷線，保留原席與名額不能兼顧時說明原因',()=>{
  const g=draft()
  next(g)
  const ids=g.teams[0].ids.slice()
  for (const id of ids) g.players[id].online=false
  completeDraft(g)
  assert.equal(screen(g).uneven,true)
  assert.match(board(screen(g)),/無法平衡/)
  assert.ok(ids.every(id=>g.players[id].team===0))
})

test('22 席六輪共 120 棒，全部 22 人輪到，同隊上場差至多一次，正常收齊與重送分開',()=>{
  const g=beforePainting()
  for (let batch=0;batch<6;batch++) {
    next(g)
    if(g.r.kind==='board') next(g)
    assert.match(board(screen(g)),/未輪到/)
    assert.deepEqual(g.plan.slice(g.pos,g.pos+4).map(r=>r.seconds),[55,51,51,30])
    for (let leg=0;leg<3;leg++) {
      assert.ok(!relayComplete(g))
      draw(g)
      assert.ok(relayComplete(g))
      next(g)
    }
    assert.equal(g.r.kind,'guess')
    for(const t of g.teams) {
      const id=t.line.at(-1)
      assert.equal(send(g,id,t.word[0]),null)
      assert.equal(send(g,id,t.word[0]),null)
      assert.equal(send(g,id,t.word[0],'extra'+batch),'DUPLICATE')
    }
    assert.ok(relayComplete(g))
    assert.ok(seal(g) && reveal(g))
  }
  for (const t of g.teams) {
    const counts=t.ids.map(id=>t.appearances[id])
    assert.equal(counts.reduce((n,i)=>n+i,0),24)
    assert.ok(spread(counts)<=1)
  }
})

test('短隊 2、3 人只交 1、2 張，封存後等全場共同 30 秒猜題',()=>{
  const g=beforePainting()
  for (const [i,n] of [2,3].entries()) for(const id of g.teams[i].ids.slice(n)) g.players[id].online=false
  next(g)
  for (const [leg,expected] of [5,4,3].entries()) {
    assert.equal(screen(g).total,expected)
    if(leg) {
      assert.match(board(screen(g)),/已封存/)
      const waiting=screen(g,g.teams[0].line.at(-1))
      assert.equal(waiting.image,undefined)
      assert.match(mobile(waiting,false,{}),/封存/)
    }
    draw(g)
    assert.ok(relayComplete(g))
    next(g)
  }
  assert.equal(g.r.seconds,30)
  assert.equal(screen(g).total,5)
  for (const [i,t] of g.teams.entries()) {
    assert.equal(t.images.length,Math.min(3,i+1))
    assert.deepEqual(screen(g,t.line.at(-1)).image,image)
  }
})

test('四人隊首棒斷線讓中繼接棒，五人隊優先候補。重整後首棒、候補看過名詞均不能改猜',()=>{
  let g=beforePainting()
  next(g)
  const short=g.teams.find(t=>t.ids.length===4),full=g.teams.find(t=>t.ids.length===5)
  const exposed=[]
  for (const t of [short,full]) {
    const first=t.line[0],sub=t===short?t.line[1]:t.ids[4]
    exposed.push(first,sub)
    assert.deepEqual(screen(g,first).prompt,t.word.slice(0,2))
    g.players[first].online=false
    assert.ok(!relayComplete(g))
    let saved=0
    assert.deepEqual(screen(g,sub,()=>saved++).prompt,t.word.slice(0,2))
    assert.equal(saved,1)
    assert.equal(t.line.length,t===short?3:4)
    g.players[first].online=true
    assert.equal(send(g,first,image),'FORBIDDEN')
    assert.equal(send(g,sub,image),null)
  }
  g=restore(g)
  for(const t of [g.teams[short.id],g.teams[full.id]]) {
    assert.equal(send(g,t.line[0],image,'again'),'DUPLICATE')
    g.players[t.line[0]].online=false
  }
  for (const t of g.teams) if(!g.answers.has(t.id)) assert.equal(send(g,t.line[0],image),null)
  next(g)
  while(g.r.kind==='paint') { draw(g);next(g) }
  for(const id of exposed) g.players[id].online=true
  for(const t of [g.teams[short.id],g.teams[full.id]]) {
    g.players[t.line.at(-1)].online=false
    const guessers=t.ids.filter(i=>eligible(g,g.players[i]))
    assert.equal(guessers.length,1)
    assert.ok(!exposed.includes(guessers[0]))
    for(const id of exposed) assert.equal(screen(g,id).image,undefined)
    assert.equal(send(g,guessers[0],t.word[0]),null)
  }
})

test('中繼中途換候補有完整六秒看圖，缺畫不靠少人當收齊，主持人能沿用上張畫',()=>{
  const g=beforePainting()
  next(g)
  draw(g);next(g)
  const five=g.teams.find(t=>t.ids.length===5)
  g.deadline-=12000
  g.players[five.line[1]].online=false
  const sub=five.ids[4]
  assert.deepEqual(screen(g,sub).image,image)
  assert.equal(send(g,sub,image,'early'),'INVALID')
  g.deadline-=6200
  assert.equal(send(g,sub,image),null)
  for (const t of g.teams) if(t!==five) assert.equal(send(g,t.line[1],image),null)
  next(g)
  const four=g.teams.find(t=>t.ids.length===4)
  g.players[four.line[2]].online=false
  draw(g,four.id)
  assert.equal(screen(g).total,5)
  assert.equal(g.answers.size,4)
  assert.ok(!relayComplete(g))
  assert.ok(seal(g))
  assert.equal(g.phase,'retry')
  assert.match(board(screen(g)),/第 3 棒缺畫/)
  assert.equal(timeline(screen(g),g.r,0,1),undefined)
  assert.ok(shortenPaint(g))
  assert.equal(g.r.kind,'guess')
  open(g)
  assert.equal(four.images.length,2)
  assert.equal(screen(g).total,5)
  assert.equal(send(g,four.line.at(-1),four.word[0]),null)
})

test('未交首棒重開只收缺件，末棒離線但只剩知情者，主持人等待回座重開，其他隊不用重送',()=>{
  const g=beforePainting(), t=g.teams[0]
  for (const i of t.ids.slice(2)) g.players[i].online=false
  next(g)
  draw(g,t.id)
  assert.ok(seal(g))
  assert.equal(screen(g).canShorten,false)
  assert.ok(!shortenPaint(g))
  assert.ok(retryPaint(g))
  open(g)
  assert.equal(g.answers.size,4)
  const [first,last]=t.line
  assert.equal(send(g,first,image),null)
  next(g)
  while(g.r.kind==='paint') { draw(g);next(g) }
  for(const team of g.teams.slice(1)) assert.equal(send(g,team.line.at(-1),team.word[0]),null)
  g.players[last].online=false
  assert.equal(eligible(g,g.players[first]),false)
  assert.ok(seal(g))
  assert.equal(g.phase,'retry')
  assert.match(board(screen(g)),/末棒缺人/)
  assert.ok(retryPaint(g))
  g.players[last].online=true
  open(g)
  assert.equal(g.answers.size,4)
  assert.equal(send(g,last,t.word[0]),null)
  assert.ok(relayComplete(g))
  assert.ok(seal(g) && reveal(g))
  assert.ok(g.awarded[0]>0)
})

test('整輪因人手不足經確認略過，戰報應收實收皆為零',()=>{
  const g=beforePainting()
  for(const t of g.teams) for(const id of t.ids.slice(1)) g.players[id].online=false
  assert.ok(advance(g,5,false,true))
  assert.equal(g.phase,'result')
  const last=sessionLog().report(g,3000).rounds.at(-1)
  assert.equal(last.kind,'guess')
  assert.deepEqual([last.expected,last.received,last.skipped],[0,0,true])
})

test('收齊後保留完整三秒換棒提示，不能重送或重設倒數',()=>{
  const g=beforePainting()
  next(g)
  g.deadline=1300
  draw(g)
  assert.ok(relayComplete(g))
  assert.equal(startHandoff(g),true)
  assert.equal(g.deadline,3000)
  assert.equal(send(g,g.teams[0].line[0],image,'extra'),'DUPLICATE')
  g.deadline=2100
  assert.equal(startHandoff(g),false)
  assert.equal(g.deadline,2100)
})
