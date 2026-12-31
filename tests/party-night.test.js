import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createParty, createNight, advance, time, openChoices, pause, receive, reveal, screen, seal, trimRound, retryPaint } from '../src/engine.js'
import { sizes } from '../src/draft.js'
import { encodeRoom, decodeRoom } from '../src/room.js'
import { timeline } from '../src/conductor.js'
import { announcement, script, fallbackLine } from '../src/commentary.js'
import { nouns, matches, puzzles, stills, sceneBank } from '../src/party.js'
import { mobile, board } from '../src/views.js'
import { sides, drawHans } from '../src/deck.js'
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
  const restored=restore(g)
  assert.deepEqual(restored.plan.map(r=>r.worth),g.plan.map(r=>r.worth))
  assert.equal(time(restored),12000)
  assert.equal(time(restore(room(2,createNight))),25000)
  close(g)
  assert.ok(trimRound(g))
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

test('每位玩家同時拿到相同提示，尚未公開的線索及答案不傳送，送出時鎖分',()=>{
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
  assert.equal(g.teams[other.team].score,Math.round(.6*value))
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
      for (const p of seats(g)) {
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
  assert.equal(paints,6)
  assert.equal(guesses,2)
  assert.equal(chosen.score,600)
  const end=screen(g,0)
  assert.equal(end.final.chapters.length,6)
  assert.equal(end.final.rank,1)
  assert.doesNotMatch(mobile(end,false,{selection:[]}),/押分|密約|抽卡/)
  assert.equal(timeline(screen(g),g.r,0,1),undefined)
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
