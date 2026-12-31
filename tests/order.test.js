import test from 'node:test'
import assert from 'node:assert/strict'
import clips from '../src/audio/zh.json' with {type:'json'}
import { announcement } from '../src/commentary.js'
import { openingOrder, orderBeats, orderVoice, orderSets, orderRound, orderState } from '../src/order.js'
import { createParty, create, screen, openChoices, receive, seal, reveal, remainingSeconds } from '../src/engine.js'
import { board, mobile, pageCount } from '../src/views.js'
import { timeline } from '../src/conductor.js'
import { encodeRoom, decodeRoom } from '../src/room.js'

function fixture() {
  return createParty([{name:'A',online:true},{name:'B',online:true}],[],()=>0)
}
test('開場排序只接受四個不同整數，拒絕重複、越界與漏牌',()=>{
  const g=fixture()
  const answer = (uid,value)=>receive(g,0,{seq:g.seq,type:'submit',uid,value})
  const key=g.r.key
  assert.equal(answer('before',key),'WRONG_PHASE')
  assert.ok(openChoices(g))
  for(const [i,v] of [[0,1,2],[0,1,2,2],[4,1,2,3],[0,1,2,3,4],[-1,2,1,0],['1',0,2,3],null,1].entries())
    assert.equal(answer('wrong'+i,v),'INVALID')
  assert.equal(answer('ok',key),null)
  assert.equal(answer('ok',key),null)
  assert.equal(answer('again',key),'DUPLICATE')
  assert.equal(g.answers.size,1)
  assert.deepEqual(screen(g,0).pick,key)
  assert.equal(screen(g,1).pick,undefined)
  assert.equal(screen(g).pick,undefined)
  assert.equal(screen(g).solution,undefined)
  assert.ok(seal(g))
  assert.equal(screen(g,1).solution,undefined)
  assert.ok(reveal(g))
  assert.equal(screen(g).perfect,1)
  assert.deepEqual(screen(g,0).solution.key,key)
  assert.deepEqual(g.history,[])
  assert.deepEqual(g.players.map(p=>p.score),[0,0])
})

test('排序題不在公開資料裡夾帶答案，六題都能對回四張牌和兩種語言',()=>{
  assert.equal(orderSets.length,6)
  for(const set of orderSets) {
    assert.equal(new Set(set.cards.map(c=>c[0])).size,4)
    for (const shuffle of [a=>a,()=>[2,0,3,1]]) {
      const r=orderRound(set,shuffle)
      const g={r,phase:'play',answers:new Map()}
      assert.notDeepEqual(r.key,[0,1,2,3])
      for (const [rank,id] of r.key.entries()) {
        assert.deepEqual(r.puzzle.cards[id],set.cards[rank].slice(0,4))
        assert.equal(r.values[rank][0],set.cards[rank][4])
      }
      const data = orderState(g,null)
      assert.deepEqual(Object.keys(data),['puzzle'])
      assert.deepEqual(Object.keys(data.puzzle),['theme','title','basis','direction','cards'])
      const s={...screen(fixture()),...data,explain:false,brief:false,paused:false}
      assert.equal(board(s).match(/class="ord-ticket"/g).length,4)
      for (const lang of [false,true]) {
        const html=mobile({...s,can:true,mine:{name:'A',team:-1,score:0}},lang,{})
        assert.equal(html.match(/class="ord-option"/g).length,4)
        assert.ok(html.includes(set.title[+lang]))
      }
    }
  }
})
test('六題放在片頭前，說明不收件，舊房維持原賽程，示範和揭曉等待旁白',()=>{
  const g=fixture()
  assert.deepEqual(g.plan.slice(0,8).map(r=>r.kind),[...Array(6).fill('order'),'intro','cube'])
  assert.equal(g.scoringVersion,11)
  assert.equal(g.plan.find(r=>r.kind==='side').seconds,30)
  for (const version of [9,10]) {
    const previous=create(g.players.map(p=>({...p})),[],()=>0,version)
    assert.equal(previous.r.kind,'intro')
    assert.equal(previous.plan.some(r=>r.kind==='order'),false)
    assert.equal(previous.plan.find(r=>r.kind==='side').seconds,35)
  }
  assert.ok(screen(g).explain)
  assert.equal(screen(g).puzzle,undefined)
  const demoHtml=board(screen(g))
  assert.match(demoHtml,/黃金估價師/)
  assert.match(demoHtml,/破冰示範/)
  assert.equal(demoHtml.match(/data-card=/g).length,4)
  assert.doesNotMatch(mobile(screen(g,0),false,{}),/id="submit"/)
  const initial=remainingSeconds(g)
  const demo=timeline(screen(g),g.r,0,1)
  assert.deepEqual(demo.voice,[{clip:clips[orderVoice.explain],delay:.2}])
  assert.ok(demo.ms>=(clips[orderVoice.explain][2]+1.2)*1000)
  assert.ok(openChoices(g))
  assert.ok(Math.abs(initial-remainingSeconds(g)-demo.ms/1000)<.000001)
  assert.equal(timeline(screen(g),g.r,0,1),undefined)
  assert.equal(g.duration,16000)
  for(const [phase,ms,action] of [['sealed',1000,'reveal'],['result',Math.max(7000,Math.ceil((clips[orderVoice.join[1]][2]+1.55)*1000)),'next']]){
    const s={...screen(g),phase}
    assert.equal(pageCount(s),1)
    const slide=timeline(s,g.r,0,1)
    assert.equal(slide.action,action)
    assert.equal(slide.ms,ms)
    assert.deepEqual(slide.voice,phase==='sealed'?[]:[{clip:clips[orderVoice.join[1]],delay:.55}])
  }
})
test('破冰題重新整理保留牌序與正確題號',()=>{
  const g=fixture()
  const raw=encodeRoom({game:g,players:g.players,code:'ABCDEF',token:'test',revision:1,
    seats:new Map(g.players.map(p=>[p,String(p.id)])),extra:[]})
  const restored=decodeRoom(raw,()=>0).game
  assert.deepEqual(restored.r,g.r)
  assert.equal(screen(restored).round,'1/6')
})

test('開局抽四人，首次入房排序不帶時間、原位或私有欄位，離線不足改範例',()=>{
  const players=['乙','甲','丁','丙','戊','己'].map((name,i)=>({name,online:i!==1,joined:100+i}))
  const sample=openingOrder(players,a=>a.reverse())
  assert.deepEqual(sample.cards.map(c=>c[0]),['丁','丙','戊','己'])
  assert.match(openingOrder(players.slice(0,4),a=>a).basis[0],/範例/)
  const g=createParty(players,[],()=>0)
  assert.ok(openChoices(g))
  const phone=screen(g,2)
  assert.equal(phone.mine.id,undefined)
  assert.equal(screen(g).crew,undefined)
  assert.equal(phone.solution,undefined)
  assert.equal(phone.players,undefined)
  assert.ok(phone.puzzle.cards.every(c=>c.length===4 && !c.includes('甲')))
  assert.deepEqual(g.r.key.map(i=>g.r.puzzle.cards[i][0]),players.filter(p=>g.r.puzzle.cards.some(c=>c[0]===p.name)).map(p=>p.name))
  assert.equal(announcement(g.r,'play'),orderVoice.join[0])
})

test('黃金估價師十三段錄音、六題四張牌，依序揭曉後保留原牌',()=>{
  const {plan}=fixture()
  assert.deepEqual(orderSets.map(x=>x.theme),['join','ticket','gear','burger','books','counts'])
  const lines=Object.values(orderVoice).flat()
  assert.equal(new Set(lines.map(text=>clips[text]?.join('/'))).size,13)
  for(const r of plan.slice(0,6)){
    const [ask,answer]=orderVoice[r.puzzle.theme]
    assert.ok(clips[ask][2] > 0 && clips[ask][2]+.25<r.seconds)
    assert.equal(announcement(r,'play'),ask)
    const state={kind:'order',scoringVersion:11,phase:'result',puzzle:r.puzzle,solution:r,mine:{name:'A',team:-1,score:0}}
    const slide=timeline(state,r,0,1)
    assert.deepEqual(slide.voice,[{clip:clips[answer],delay:.55}])
    assert.ok(slide.ms>=1000*(clips[answer][2]+.55))
    const beats=orderBeats(r.puzzle.theme)
    assert.equal(beats.length,4)
    assert.ok(beats.every((at,i)=>at>=.74 && (!i || at>beats[i-1])))
    assert.ok(slide.ms>(beats[3]+1)*1000)
    for(const html of [board(state),mobile(state,false,{}),mobile(state,true,{})]){
      assert.doesNotMatch(html,/ord-catch|ord-net|魚群|網裡的大魚/)
      assert.deepEqual([...html.matchAll(/data-card="(\d)"/g)].map(m=>Number(m[1])),r.key)
      for(const at of beats) assert.ok(html.includes('--at:'+at+'s'))
    }
    if(r.puzzle.theme==='counts'){
      assert.deepEqual(r.values.map(v=>v[0]),['5 顆','6 口','12 籃','300 人'])
      assert.doesNotMatch(ask+answer,/魚/)
    }
    if(r.puzzle.theme==='ticket'){
      for(const html of [board(state),mobile(state,false,{}),mobile(state,true,{})]){
        assert.match(html,/113/)
        for(const card of r.puzzle.cards) assert.ok(html.includes(card[2]))
      }
    }
  }
})
