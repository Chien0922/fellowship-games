import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { create, createParty, createNight, advance, time, openChoices, pause, receive, reveal, screen, seal, trimRound, retryPaint, remainingSeconds, addLatePlayer } from '../src/engine.js'
import { sizes } from '../src/draft.js'
import { encodeRoom, decodeRoom } from '../src/room.js'
import { timeline } from '../src/conductor.js'
import { announcement, script, fallbackLine } from '../src/commentary.js'
import { nouns, matches, puzzles, stills, sceneBank } from '../src/party.js'
import { mobile, board, pageCount } from '../src/views.js'
import { sides, drawHans, privatePack } from '../src/deck.js'
import { hans } from '../src/hans.js'
import clips from '../src/audio/zh.json' with { type: 'json' }

const room = (n=8, create=createParty) => create(
  Array.from({length:n}, (_,i) => ({online:true,name:'座位'+i,gender:i%2?'m':'f'})), [], ()=>0)
const seats = g => g.players.filter(p=>screen(g,p.id).can)
let id=0
function submit(g,p,value,type='submit') {
  return receive(g,p.id,{type,seq:g.seq,uid:'t'+(++id),value})
}
function restore(g) {
  const raw=encodeRoom({game:g,players:g.players,code:'ABCDEF',token:'test',revision:1,
    seats:new Map(g.players.map(p=>[p,String(p.id)])),extra:[]})
  const game=decodeRoom(raw,()=>0).game
  for (const p of game.players) p.online=true
  return game
}
const start = g => { while (g.brief) assert.ok(openChoices(g)) }
function close(g) {
  assert.ok(seal(g))
  assert.ok(reveal(g))
}
function go(g,kind) {
  for (let i=0;g.r.kind!==kind;i++) {
    assert.ok(i<120)
    start(g)
    if (g.phase==='play') close(g)
    assert.ok(advance(g,sizes(g.players.length)[0]))
  }
}
const strokes=[[[2,9],[20,30],[40,50]],[[6,18],[5,6]]]

test('六關各一百分，題值洗牌後固定，重連、舊房、縮題不破壞賽程',()=>{
  const g=room()
  for (const k of ['pact','mission','stake','reveal','offer','standings']) assert.ok(!g.plan.some(r=>r.kind===k))
  for (const k of ['side','cube','bible','art','port','relay']) {
    const values=g.plan.filter(r=>r.kind===k).map(r=>r.worth)
    assert.equal(values.reduce((a,b)=>a+b),100)
    assert.equal(new Set(values).size,values.length)
  }
  assert.ok(g.plan.filter(r=>r.kind==='cube').every(r=>r.hide===false))
  go(g,'intro')
  const restored=restore(g)
  assert.deepEqual(restored.plan.map(r=>r.worth),g.plan.map(r=>r.worth))
  assert.equal(time(restored),12000)
  assert.equal(time(restore(room(2,createNight))),25000)
  close(g)
  for (let count=5;count>=3;count--) {
    const before=remainingSeconds(g)
    assert.ok(trimRound(g))
    assert.ok(remainingSeconds(g)<before)
    const cubes=g.plan.filter(r=>r.kind==='cube')
    assert.equal(cubes.length,count)
    assert.equal(cubes.reduce((s,r)=>s+r.worth,0),100)
    assert.equal(new Set(cubes.map(r=>r.worth)).size,count)
  }
  assert.equal(trimRound(g),false)
  assert.ok(!g.plan.some((r,i)=>r.kind==='board' && g.plan[i+1]?.kind==='board'))
  assert.deepEqual(g.plan.filter(r=>r.kind==='cube').map(r=>r.worth).sort(),[28,33,39])
  assert.ok(advance(g))
  assert.equal(screen(g).explain,true)
  assert.ok(openChoices(g))
  assert.equal(screen(g).heights,undefined)
  assert.equal(submit(g,g.players[0],g.r.key),'WRONG_PHASE')
  assert.equal(submit(g,g.players[0],'focus','use'),'INVALID')
  start(g)
  assert.equal(time(g),20000)
  assert.equal(screen(g,0).worth,g.r.worth)
  assert.equal(submit(g,g.players[0],g.r.key),null)
  close(g)
  assert.equal(g.players[0].score,g.r.worth)
})

test('每位玩家同時拿到相同提示，尚未公開的線索及答案不傳送，送出時鎖定上限並依答對順序給分',()=>{
  const g=room(40)
  go(g,'bible')
  start(g)
  const value=g.r.worth
  assert.equal(seats(g).length,g.teams.length)
  const captain=seats(g)[0]
  for (const [i,at] of [0,7000,14000].entries()) {
    g.deadline=g.duration-at
    for (const phone of [screen(g), ...g.players.map(p=>screen(g,p.id))]) {
      assert.deepEqual(phone.hints,g.r.clues.slice(0,i+1))
      assert.equal(phone.clues,undefined)
      assert.equal(phone.key,undefined)
      assert.equal(phone.why,undefined)
      assert.equal(phone.currentValue,Math.round(value*[1,.8,.6][i]))
    }
    if (!i) assert.equal(submit(g,captain,g.r.key),null)
  }
  assert.equal(screen(g,captain.id).lockedValue,value)
  const other=seats(g).find(p=>p.team!==captain.team)
  assert.equal(submit(g,other,g.r.key),null)
  close(g)
  assert.equal(g.teams[captain.team].score,value)
  assert.equal(g.teams[other.team].score,Math.round(.6*value)*85/100)
})

test('完整八人場，內建讀題與解說都有語音，總分最高 600，沒有能力或押分',()=>{
  const g=room()
  const chosen=g.players[0]
  let paints=0, guesses=0
  while(g.phase!=='end') {
    while(g.brief) {
      const host=screen(g), slide=timeline(host,g.r,0,1)
      assert.equal(slide.action,'open')
      assert.equal(slide.voice.length,1,g.r.kind)
      assert.notDeepEqual(slide.voice[0].clip,clips[fallbackLine(false)])
      assert.equal(seats(g).length,0)
      openChoices(g)
    }
    const r=g.r
    if(g.phase==='play') {
      if(r.kind==='paint') {
        paints++
        if (r.leg) g.deadline-=6100
      }
      if(r.kind==='guess') guesses++
      // A perfect game requires the same player's team to answer first on every relay.
      const senders=seats(g).sort((a,b)=>Number(b.team===chosen.team)-Number(a.team===chosen.team))
      for (const p of senders) {
        const state=screen(g,p.id)
        const value=({first:p.id===0?0:4,port:p.id===0?0:4,draft:r.pick?.ids[0],
          paint:strokes,guess:g.teams[p.team]?.word?.[0]})[r.kind] ?? r.key
        if (r.kind==='guess') {
          assert.deepEqual(state.image,strokes)
          assert.equal(state.options,undefined)
          assert.equal(state.word,undefined)
          assert.equal(state.letters[0],value.length)
          assert.equal(submit(g,p,0),'INVALID')
          assert.equal(submit(g,p,'  '),'INVALID')
          assert.match(mobile(state,false,{selection:[]}),/guessText/)
        }
        if (r.kind==='paint') assert.equal(submit(g,p,[[[13,18],[1,1]]]),'INVALID')
        assert.equal(submit(g,p,value),null,r.kind)
      }
      close(g)
      if(['art','side','bible','guess','cube','port'].includes(r.kind)) {
        const slide=timeline(screen(g),r,0,1)
        assert.notDeepEqual(slide.voice[0].clip,clips[fallbackLine(true)])
        assert.ok(slide.voice.every(({clip,delay})=>slide.ms>=(clip[2]+delay)*1000))
      }
    }
    assert.ok(advance(g,2))
  }
  assert.equal(paints,18)
  assert.equal(guesses,6)
  assert.equal(chosen.score,600)
  const end=screen(g,0)
  assert.equal(end.final.chapters.length,6)
  assert.equal(end.final.rank,1)
  assert.doesNotMatch(mobile(end,false,{selection:[]}),/押分|密約|抽卡/)
  assert.equal(timeline(screen(g),g.r,0,1),undefined)
})

test('2–40 人每種合法隊數皆排在 70–90 分鐘，六關配分完整，同場名詞不重複',()=>{
  for (let n=2;n<=40;n++) {
    const g=room(n)
    for(const k of sizes(n)) {
      const minutes=remainingSeconds(g,k)/60
      const instantPicks=minutes-(k===1 ? 0 : 8*(n-k)/60)
      assert.ok(instantPicks>=70 && minutes<=90, n+' 人 '+k+' 隊 '+minutes)
    }
    for(const [kind,count] of Object.entries({cube:6,side:10,first:3,port:3,bible:8,art:10,relay:6})) {
      const rows=g.plan.filter(r=>r.kind===kind)
      assert.equal(rows.length,count)
      assert.equal(rows.reduce((sum,r)=>sum+r.worth,0),100)
      assert.ok(rows.every(r=>Number.isInteger(r.worth)&&r.worth>0))
      if(kind==='side') assert.equal(new Set(rows.map(r=>r.q[0])).size,count)
      if(kind==='bible') assert.equal(new Set(rows.map(r=>r.clues[0][0])).size,count)
      if(kind==='art') assert.equal(new Set(rows.map(r=>r.id)).size,count)
      if(kind==='cube') assert.ok(rows.every(r=>r.key<=65 && !r.hide && Math.max(...r.heights)<=5))
    }
    assert.equal(new Set(g.wordDeck.map(word=>word[0])).size,60)
    assert.equal(g.plan.filter(r=>r.kind==='side' && r.id).length,7)
  }
})

test('按投影實際順序逐頁累計，開局、每次換題與回放估時均算到頒獎結束',()=>{
  for(const [n,k] of [[2,1],[3,1],[8,2],[30,6],[40,10]]) {
    const g=room(n)
    const expected=remainingSeconds(g,k)
    let elapsed=0
    const check=(page=0)=>assert.ok(Math.abs(elapsed+remainingSeconds(g,k,false,page)-expected)<.001,
      [n,k,g.seq,g.r.kind,g.phase,page].join('/'))
    const slides=()=>{
      const state=screen(g), count=pageCount(state)
      for(let page=0;page<count;page++) {
        check(page)
        elapsed+=timeline(state,g.r,page,count).ms/1000
      }
    }
    const prompts=new Set(), artists=new Set(), guessers=new Set()
    while(g.phase!=='end') {
      const r=g.r
      while(g.brief) { slides(); assert.ok(openChoices(g)) }
      if(g.phase==='play') {
        check()
        elapsed+=time(g)/1000
        if (r.kind==='paint') {
          if(r.leg) g.deadline-=6100
          for(const p of seats(g)) {
            if(!r.leg) {
              const noun=screen(g,p.id).prompt[0]
              assert.ok(!prompts.has(noun))
              prompts.add(noun)
              artists.add(p.id)
            }
            assert.equal(submit(g,p,strokes),null)
          }
        }
        if (r.kind==='guess') for(const p of seats(g)) guessers.add(p.id)
        assert.ok(seal(g))
        if(!['intro','scene','first','draft','paint'].includes(r.kind)) slides()
        assert.ok(reveal(g))
      }
      if(!['scene','first','draft','paint'].includes(r.kind)) slides()
      assert.ok(advance(g,k))
    }
    assert.equal(artists.size,n)
    assert.equal(guessers.size,n)
    assert.equal(remainingSeconds(g,k),0)
    check()
  }
})

test('新房固定六輪傳畫，縮題保留連續棒次，舊房保留原賽程',()=>{
  const g=room(2)
  for (const name of ['阿三','阿四']) assert.equal(addLatePlayer(g,{name,online:true,gender:'f'}),null)
  go(g,'rank')
  assert.ok(advance(g,1))
  assert.equal(g.plan.filter(r=>r.kind==='relay').length,6)
  go(g,'art')
  while(g.r.kind==='art') { start(g); close(g); assert.ok(advance(g)) }
  // The first board is halfway through the scenes.
  assert.ok(advance(g))
  while(g.r.kind==='art') { start(g); close(g); assert.ok(advance(g)) }
  assert.ok(trimRound(g))
  assert.ok(trimRound(g))
  const saved=restore(g)
  const relays=saved.plan.filter(r=>r.kind==='relay')
  assert.deepEqual(relays.map(r=>r.batch),[0,1,2,3])
  assert.equal(relays.reduce((sum,r)=>sum+r.worth,0),100)
  assert.equal(remainingSeconds(saved),remainingSeconds(g))
  assert.deepEqual(saved.wordDeck,g.wordDeck)
  const old=restore(room(8,(players,extra,clock)=>create(players,extra,clock,6)))
  assert.equal(old.plan.filter(r=>r.kind==='relay').length,2)
  assert.equal(old.plan.filter(r=>r.kind==='side').length,5)
  assert.ok(pause(old))
  go(old,'paint')
  assert.deepEqual(old.plan.slice(old.pos,old.pos+4).map(r=>r.seconds),[45,41,41,30])
})

test('五題私人題包只替換選邊站內建題，縮題時完整保留',()=>{
  const extra=privatePack(Array.from({length:5},(_,i)=>({
    question:['私人題目'+i,'Question '+i], choices:[['是','Yes'],['否','No']],
    explanation:['範例','Example'], source:['私人題包','Private pack'],
  })))
  const g=room(8,(players,_,clock)=>createParty(players,extra,clock))
  go(g,'board')
  assert.equal(screen(g).midway,true)
  assert.equal(screen(g,0).nextChapter,'cube')
  assert.ok(advance(g))
  go(g,'board')
  assert.equal(screen(g,0).nextChapter,'side')
  const sides=()=>g.plan.filter(r=>r.kind==='side')
  assert.equal(sides().length,10)
  assert.equal(sides().filter(r=>r.source).length,5)
  for(let i=0;i<5;i++) assert.ok(trimRound(g))
  assert.equal(trimRound(g),false)
  assert.equal(sides().length,5)
  assert.ok(sides().every(r=>r.source))
  assert.equal(sides().reduce((total,r)=>total+r.worth,0),100)
})

test('彩色畫作、畫家順序與名詞在主持頁重整後仍保留，答案只揭給該隊',()=>{
  let g=room()
  go(g,'paint')
  while (g.r.kind==='paint') {
    start(g)
    if (g.r.leg) {
      assert.equal(submit(g,seats(g)[0],strokes),'INVALID')
      g.deadline-=6200
    }
    for(const p of seats(g)) assert.equal(submit(g,p,strokes),null)
    g=restore(g)
    assert.ok(pause(g))
    close(g)
    assert.ok(advance(g))
  }
  start(g)
  const [p,q]=seats(g)
  assert.equal(submit(g,p,g.teams[p.team].word[1].toUpperCase()),null)
  assert.equal(submit(g,q,'<b>錯誤</b>'),null)
  close(g)
  assert.equal(screen(g,p.id).correct,true)
  assert.equal(screen(g,q.id).correct,false)
  assert.equal(screen(g,q.id).chains,undefined)
  assert.match(board(screen(g),q.team),/&lt;b&gt;/)
  assert.equal(screen(g).chains[p.team].images.length,3)
  assert.equal(screen(g).chains[p.team].points,g.r.worth)
})

test('缺圖可略過，保留已送出的隊伍。全數缺圖時可繼續',()=>{
  for(const partial of [true,false]) {
    const g=room()
    go(g,'paint')
    start(g)
    const p=seats(g)[0]
    if (partial) assert.equal(submit(g,p,strokes),null)
    assert.ok(seal(g))
    assert.equal(timeline(screen(g),g.r,0,1).action,'skip')
    assert.ok(retryPaint(g,true))
    if (partial) assert.deepEqual(g.teams[p.team].images,[strokes])
    else {
      assert.equal(g.r.kind,'guess')
      assert.equal(g.phase,'result')
      assert.ok(screen(g).chains.every(c=>c.skipped))
    }
  }
})

test('繁英名詞接受常用別名、全形英文與空白，無選項索引捷徑',()=>{
  const words=nouns.flat(),find=zh=>words.find(w=>w[0]===zh)
  assert.ok(words.length>=24)
  assert.ok(matches(find('腳踏車'),' 單 車 '))
  assert.ok(matches(find('雨傘'),' ＵＭＢＲＥＬＬＡ '))
  assert.ok(matches(find('魚網'),'漁網'))
  assert.ok(!matches(find('雨傘'),'雨'))
  assert.ok(!matches(find('腳踏車'),1))
})

test('內建題庫、線索、圖檔、數量與分頁計時全部覆蓋',()=>{
  assert.deepEqual(script().sort(),Object.keys(clips).sort())
  for(const r of [...sides(), ...hans.map(drawHans), ...puzzles(), ...stills()]) {
    for(const phase of ['read','result']) assert.ok(clips[announcement(r,phase)],r.q[0])
    for (const hint of r.clues ?? []) assert.ok(clips[hint[0]][2]+.45<7)
  }
  for (const bank of new Set(Object.values(clips).map(v=>v[0])))
    assert.ok(readFileSync('src/audio/zh'+bank+'.mp3').length>10000)
  assert.equal(sceneBank.length,10)
  for(const [id] of sceneBank) assert.equal(readFileSync('src/art/'+id+'.jpg').readUInt16BE(),0xffd8)
  const g=room(40)
  go(g,'board')
  assert.equal(timeline(screen(g),g.r,0,4).action,'more')
  assert.equal(timeline(screen(g),g.r,3,4).action,'next')
})

test('本機私人題包以裝置朗讀，缺少中文語音時保留通用預錄提示',()=>{
  const r={kind:'side', q:['測試用的本機題幹','A test question'], options:[['橘色','Orange'],['紫色','Purple']],
    key:0, why:['本機解說','Local explanation'],source:['測試','Example']}
  const state={seq:2,kind:'side',scoringVersion:6}
  const [question]=timeline({...state,phase:'play',brief:true},r,0,1).voice
  const [answer]=timeline({...state,phase:'result'},r,0,1).voice
  assert.equal(question.localText,r.q[0])
  assert.match(answer.localText,/橘色。.*本機解說/)
  assert.deepEqual(question.clip,clips[fallbackLine(false)])
  assert.deepEqual(answer.clip,clips[fallbackLine(true)])
  assert.ok(!Object.hasOwn(clips,question.localText))
})

test('新房各區一到四席，E 不限。公布人數後可換一次，按最後人數結算',()=>{
  for (const n of [2,8,40]) {
    const g=room(n)
    assert.equal(g.scoringVersion,11)
    assert.ok(g.plan.filter(r=>r.kind==='side').every(r=>r.options.length===2 && r.options[r.key]))
    go(g,'first')
    start(g)
    assert.deepEqual(screen(g).limits,[1,2,3,4])
    assert.doesNotMatch(board(screen(g)),/沒初選不能改選/)
    assert.match(mobile(screen(g,0),false,{selection:[]}),/確認送出/)
    for (let i=0;i<n;i++) assert.equal(submit(g,g.players[i],i<2?0:4),null)
    close(g)
    assert.ok(advance(g))
    start(g)
    assert.deepEqual(screen(g).initial,[2,0,0,0,n-2])
    if (n===8) assert.equal(submit(g,g.players[1],1),null)
    close(g)
    assert.equal(g.players[0].score,n===8?g.r.pays[0]:0)
    if(n>2) {
      assert.equal(g.players[2].score,g.r.pays[4])
      assert.equal(g.players.at(-1).score,g.r.pays[4]*85/100)
    }
  }
})
test('猜謎自動示範三條提示和解答，回座可繼續，不提前公布正式題或收件',()=>{
  let g=room()
  go(g,'bible')
  const score=g.teams.map(t=>t.score)
  const seq=g.seq
  for (let i=1;i<=4;i++) {
    assert.ok(openChoices(g))
    if (i===2) g=restore(g)
    const s=screen(g), phone=screen(g,0)
    assert.equal(s.example,i)
    assert.equal(phone.example,i)
    assert.equal(s.seq,seq)
    assert.equal(phone.can,false)
    assert.equal(phone.hints,undefined)
    assert.equal(phone.options,undefined)
    assert.equal(phone.q,undefined)
    assert.equal(phone.key,undefined)
    assert.match(mobile(phone,true,{}),/Practice/)
    assert.match(board(s),i===4?/第二條提示時答對/:/示範題/)
    assert.doesNotMatch(board(s),new RegExp(g.r.clues[0][0]))
    const slide=timeline(s,g.r,0,1)
    assert.equal(slide.action,'open')
    assert.equal(slide.voice.length,1)
    if (i<4) assert.equal(slide.ms,7000)
  }
  start(g)
  assert.equal(screen(g).example,undefined)
  assert.equal(screen(g).hints.length,1)
  assert.deepEqual(g.teams.map(t=>t.score),score)
  assert.equal(g.answers.size,0)
})

test('舊房重連仍使用原本的席位比例、說明與語音',()=>{
  for (const version of [6,7]) {
    const previous=room(30,(players,extra,clock)=>create(players,extra,clock,version))
    go(previous,'first')
    const g=restore(previous)
    const s=screen(g)
    assert.deepEqual(s.limits,[2,4,6,10])
    assert.doesNotMatch(board(s),/兩人都坐 A 區/)
    assert.doesNotMatch(mobile(screen(g,0),false,{}),/一、二、三、四/)
    const text=announcement(g.r,'explain',version)
    assert.match(text,/看看各區有幾個位子/)
    assert.deepEqual(timeline(s,g.r,0,1).voice[0].clip,clips[text])
  }
})

test('六關示範各播一次，逐頁配音、自動解答，不收件、不換題、不改分',()=>{
  let g=room()
  const stages={cube:3,side:3,first:3,bible:4,art:3,paint:5}
  for(const [kind,n] of Object.entries(stages)) {
    go(g,kind)
    const seq=g.seq
    const scores=()=>[...g.players,...g.teams].map(p=>p.score)
    const before=scores()
    const keys=new Set()
    for(let i=1;i<=n;i++) {
      assert.ok(openChoices(g))
      if(i===2) g=restore(g)
      const s=screen(g)
      assert.equal(s.example,i,kind)
      assert.equal(s.seq,seq)
      const projection=board(s)
      assert.match(projection,/示範題 · 不計分/)
      assert.equal(projection.includes('data-answer="true"'),i===n)
      if(kind==='side') {
        assert.equal((projection.match(/data-choice=/g)??[]).length,2)
        assert.doesNotMatch(projection,/希臘人/)
      }
      const slide=timeline(s,g.r,0,1)
      assert.equal(slide.action,'open')
      keys.add(slide.key)
      assert.equal(slide.voice.length,1)
      assert.notDeepEqual(slide.voice[0].clip,clips[fallbackLine(false)])
      assert.ok(slide.ms>slide.voice[0].clip[2]*1000)
      for(const p of g.players) {
        const state=screen(g,p.id)
        assert.equal(state.can,false)
        assert.equal(state.example,i)
        assert.equal(state.key,undefined)
        assert.equal(state.prompt,undefined)
        assert.equal(state.q,undefined)
        assert.equal(state.options,undefined)
        assert.equal(submit(g,p,0),'WRONG_PHASE')
        const phone=mobile(state,p.id%2===0,{})
        assert.match(phone,p.id%2===0?/Practice/:/示範題/)
        assert.doesNotMatch(phone,/id="submit"/)
        if(kind==='side') assert.equal((phone.match(/data-choice=/g)??[]).length,2)
      }
      assert.deepEqual(scores(),before)
      assert.equal(g.answers.size,0)
    }
    assert.equal(keys.size,n)
    assert.ok(openChoices(g))
    assert.equal(screen(g).example,undefined)
    assert.ok(g.brief && !g.explain)
    assert.ok(openChoices(g))
    assert.equal(g.seq,seq)
    assert.equal(g.brief,false)
    assert.deepEqual(scores(),before)
  }
})

test('舊版八號賽程只示範猜謎，回座時不插入新的示範',()=>{
  const g=room(8,(players,extra,clock)=>create(players,extra,clock,8))
  go(g,'cube')
  assert.ok(openChoices(g))
  assert.equal(screen(g).example,undefined)
  go(g,'bible')
  assert.ok(openChoices(g))
  assert.equal(screen(g).example,1)
})

test('六關 43 題都按主持端有效收件順序逐名降分，40 人與 10 隊不因取整並列',()=>{
  let g=room(40)
  const counts={}
  let pairs=0
  while(g.phase!=='end') {
    start(g)
    const r=g.r, k=r.kind
    if(g.phase==='play') {
      if(k==='paint' && r.leg) g.deadline-=6100
      const senders=seats(g).reverse()
      for(const [index,p] of senders.entries()) {
        if(k==='port') continue // All keep E in initial order.
        const value=({first:4,draft:r.pick?.ids[0],paint:strokes,guess:g.teams[p.team]?.word?.[0]})[k] ?? r.key
        g.deadline-=100
        assert.equal(submit(g,p,value),null,k)
        if(k==='cube' && index===19) { g=restore(g); assert.ok(pause(g)) }
      }
      close(g)
      if(['cube','side','port','bible','art','guess'].includes(k)) {
        counts[k]=(counts[k]||0)+1
        const gains=senders.map((p,i)=>{
          const phone=screen(g,p.id)
          assert.equal(phone.answerRank,i+1)
          assert.match(mobile(phone,true,{selection:[]}),new RegExp((k==='port'?'Pick':'Correct answer')+' no. '+(i+1)))
          return phone.awarded
        })
        const max=k==='port'?r.pays[4]:r.worth
        assert.equal(gains[0],max)
        assert.equal(gains.at(-1),Math.round(max*85)/100)
        for(let i=1;i<gains.length;i++) {
          assert.ok(gains[i-1]>gains[i],k+' '+gains)
          pairs++
        }
        for(const p of g.players) {
          const state=screen(g,p.id)
          assert.equal(state.awarded,g.gains[p.team<0?p.id:p.team])
          assert.equal(state.awarded,Number(state.awarded.toFixed(2)))
          assert.ok(mobile(state,false,{selection:[]}).includes('本題實得'))
        }
      }
    }
    assert.ok(advance(g,10))
  }
  assert.deepEqual(counts,{cube:6,side:10,port:3,bible:8,art:10,guess:6})
  assert.equal(pairs,957)
  for(const p of g.players) {
    const f=screen(g,p.id).final
    assert.equal(p.score,Number(f.chapters.reduce((sum,row)=>sum+row[1],0).toFixed(2)))
    assert.ok(p.score<=600)
  }
})

test('錯答、漏答、重送不占名次。同一毫秒按收件順序，舊房維持同分',()=>{
  for(const v of [9,10]) {
    const g=room(8,(players,extra,clock)=>create(players,extra,clock,v))
    go(g,'side')
    start(g)
    const answer=g.r.key, max=g.r.worth
    assert.equal(submit(g,g.players[2],1-answer),null)
    assert.equal(submit(g,g.players[5],answer),null)
    assert.equal(submit(g,g.players[5],answer),'DUPLICATE')
    assert.equal(submit(g,g.players[1],answer),null)
    close(g)
    assert.equal(screen(g,2).answerRank,undefined)
    assert.equal(g.awarded[2],0)
    assert.equal(g.awarded[0],0)
    assert.equal(g.awarded[5],max)
    assert.equal(g.awarded[1],v===9?max:85*max/100)
  }
})

test('原區保留初選順序，換區按換入順序，超額歸零，復原不改排序',()=>{
  let g=room()
  go(g,'first')
  start(g)
  for(const [i,v] of [[3,2],[7,0],[5,0],[2,1],[1,3],[4,3],[6,3]])
    assert.equal(submit(g,g.players[i],v),null)
  close(g)
  assert.ok(advance(g))
  start(g)
  for(const [i,v] of [[4,2],[1,2],[6,1]]) assert.equal(submit(g,g.players[i],v),null)
  g=restore(g)
  assert.ok(pause(g))
  close(g)
  assert.equal(g.awarded[3],g.r.pays[2])
  assert.equal(screen(g,6).answerRank,2)
  assert.equal(screen(g,3).answerRank,1)
  assert.equal(screen(g,1).answerRank,3)
  assert.ok(g.awarded[3]>g.awarded[4] && g.awarded[4]>g.awarded[1])
  assert.ok(g.awarded[2]>g.awarded[6] && g.awarded[6]>g.awarded[3])
  for(const id of [0,5,7]) assert.equal(g.awarded[id],0)
})

test('線索與場景的時間上限和名次一起生效，收題前不洩漏順序，取消題目不影響下一題',()=>{
  for(const kind of ['bible','art']) {
    const g=room(40)
    go(g,kind)
    start(g)
    assert.equal(submit(g,seats(g)[0],g.r.key),null)
    assert.ok(seal(g))
    assert.ok(reveal(g,true))
    assert.ok(advance(g,8))
    start(g)
    const senders=seats(g).reverse()
    for(const [i,p] of senders.entries()) {
      g.deadline=g.duration-(i===0?0:14000+i)
      assert.equal(submit(g,p,g.r.key),null)
      const phone=screen(g,p.id)
      assert.equal(phone.answerRank,undefined)
      assert.match(mobile(phone,false,{selection:[]}),/結算時依答對順序給分/)
    }
    close(g)
    const max=g.r.worth
    const last=Math.round(max*(kind==='art' ? .3 : .6))
    assert.equal(g.gains[senders[0].team],max)
    assert.equal(g.gains[senders.at(-1).team],last*85/100)
    const awards=senders.map(p=>screen(g,p.id).awarded)
    assert.ok(awards.every((v,i)=>v>0 && (!i || v<awards[i-1])))
  }
})

test('當棒的人斷線且無人遞補，隊友手機提示請他重連，不顯示空白名字', () => {
  const g = createParty(Array.from({ length: 4 }, (_, i) => ({ name: 'P' + i, gender: i % 2 ? 'm' : 'f', online: true })), [], () => 0)
  while (g.r.kind !== 'paint' || g.brief) {
    if (g.brief) assert(openChoices(g))
    else {
      if (g.phase === 'play') seal(g)
      if (g.phase === 'sealed') reveal(g)
      assert(advance(g, 1))
    }
  }
  const [team] = g.teams
  const waiting = team.line[1]
  assert.match(mobile(screen(g, waiting), false, {}), /還沒輪到你/)
  g.players[team.line[0]].online = false
  g.players[waiting].online = true
  // The first artist has gone and every teammate already has a leg of their own.
  const done = team.line[0]
  for (const lang of [false, true])
    for (const id of team.line.filter((i) => i !== done))
      assert.doesNotMatch(mobile(screen(g, id), lang, {}), /undefined/)
  while (g.r.leg === 0) { g.players[done].online = true; receive(g, done, { type: 'submit', uid: 'a', seq: g.seq, value: [[[2, 9], [1, 2], [3, 4]]] }); seal(g); reveal(g); advance(g, 1); openChoices(g) }
  g.players[waiting].online = false
  assert.match(mobile(screen(g, done), false, {}), /這一棒的隊友斷線了/)
  assert.match(mobile(screen(g, done), true, {}), /offline/)
})

test('二選一的新房在投影、手機與下一關提示都用同一個關卡名稱', () => {
  const g = createParty(Array.from({ length: 4 }, (_, i) => ({ name: 'P' + i, gender: i % 2 ? 'm' : 'f', online: true })), [], () => 0)
  while (g.r.kind !== 'side') {
    if (g.brief) openChoices(g)
    else {
      if (g.phase === 'play') seal(g)
      if (g.phase === 'sealed') reveal(g)
      if (g.r.kind === 'board' && !g.r.midway) assert.match(mobile(screen(g, 0), false, {}), /下一關 · 聖經二選一/)
      assert(advance(g, 1))
    }
  }
  assert.match(board(screen(g)), /個人戰 2\/3 · 聖經二選一/)
  assert.doesNotMatch(board(screen(g)) + mobile(screen(g, 0), false, {}), /選邊站/)
})
