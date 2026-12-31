import test from 'node:test'
import assert from 'node:assert/strict'
import { orderSets, orderRound, orderState } from '../src/order.js'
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
test('六題放在片頭前，說明不收件，舊房維持原賽程，畫面與揭曉不配音',()=>{
  const g=fixture()
  assert.deepEqual(g.plan.slice(0,8).map(r=>r.kind),[...Array(6).fill('order'),'intro','cube'])
  assert.equal(create(g.players.map(p=>({...p})),[],()=>0,9).r.kind,'intro')
  assert.ok(screen(g).explain)
  assert.equal(screen(g).puzzle,undefined)
  assert.match(board(screen(g)),/破冰示範/)
  assert.doesNotMatch(mobile(screen(g,0),false,{}),/id="submit"/)
  const initial=remainingSeconds(g)
  const demo=timeline(screen(g),g.r,0,1)
  assert.deepEqual(demo.voice,[])
  assert.equal(demo.ms,10000)
  assert.ok(openChoices(g))
  assert.ok(Math.abs(initial-remainingSeconds(g)-10)<.000001)
  assert.equal(timeline(screen(g),g.r,0,1),undefined)
  assert.equal(g.duration,16000)
  for(const [phase,ms,action] of [['sealed',1000,'reveal'],['result',7000,'next']]){
    const s={...screen(g),phase}
    assert.equal(pageCount(s),1)
    const slide=timeline(s,g.r,0,1)
    assert.deepEqual([slide.voice,slide.ms,slide.action],[[],ms,action])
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
