import test from 'node:test'
import assert from 'node:assert/strict'
import { addLatePlayer, createParty, advance, seal, reveal, openChoices, receive } from '../src/engine.js'
import { sessionLog } from '../src/recap.js'

for(const cancel of [false,true]) test((cancel?'作廢一題':'全有效')+'匿名戰報逐題加總等於實得分數，保留斷線回座且不含身分或答案', () => {
  let ms=0
  const players=['甲玩家','乙玩家'].map(name=>({name,online:true,gender:'f'}))
  const g=createParty(players,[],()=>ms)
  let log=sessionLog()
  while (g.r.kind!=='side') {
    while (g.brief) assert.ok(openChoices(g))
    if (g.phase==='play') {
      log.sample(g,ms)
      if (g.r.kind==='cube') {
        assert.equal(receive(g,0,{type:'submit',seq:g.seq,uid:'test'+g.seq,value:g.r.key}),null)
        players[1].online=false
        log.sample(g,++ms)
        players[1].online=true
      }
      log.sample(g,++ms)
      assert.ok(seal(g))
      assert.ok(reveal(g,cancel && g.r.kind==='cube' && g.history.length===2 && !g.plan.some(r=>r.void)))
      log.sample(g,++ms)
    }
    assert.ok(advance(g))
  }
  log=sessionLog(JSON.parse(JSON.stringify(log.data)))
  const report=log.report(g,ms)
  assert.equal(report.rounds.length,cancel?5:6)
  assert.equal(report.events.filter(e=>e.event==='returned').length,6)
  assert.doesNotMatch(JSON.stringify(report),/玩家|token|name|photo|answers|data:image/)
  assert.ok(players[0].score>0)
  for(const p of players) assert.equal(Math.round(report.rounds.reduce((sum,r)=>sum+r.points[p.id],0)*100)/100,p.score)
})

test('晚到的第 22 席先前題目為零分，未改區的初選仍算有效', () => {
  const players=Array.from({length:21},(_,i)=>({name:'P'+i,online:true,gender:i%2?'m':'f'}))
  const g=createParty(players,[],()=>0)
  const log=sessionLog()
  for(let i=0;i<70;i++) {
    while (g.brief) assert.ok(openChoices(g))
    if (g.phase==='play') {
      if (g.r.kind==='cube' && g.history.length===1) {
        assert.equal(addLatePlayer(g,{name:'P21',online:true,gender:'m'}),null)
      }
      if (g.r.kind==='cube' && g.history.length===2)
        assert.equal(receive(g,21,{type:'submit',seq:g.seq,uid:'late',value:g.r.key}),null)
      if (g.r.kind==='first') for(const p of players)
        assert.equal(receive(g,p.id,{type:'submit',seq:g.seq,uid:'first',value:4}),null)
      log.sample(g,i*10)
      assert.ok(seal(g))
      assert.ok(reveal(g))
      log.sample(g,i*10+1)
    }
    if (g.r.kind==='port') break
    assert.ok(advance(g))
  }
  const result=log.report(g,1000)
  assert.equal(result.rounds[0].points[21],0)
  assert.ok(result.rounds[2].points[21]>0)
  assert.equal(result.rounds.at(-1).received,0)
  assert.equal(result.rounds.at(-1).effective,22)
  assert.equal(result.rounds.at(-1).retained,22)
})

test('短暫斷線不被合併掉，講解不含暫停時間且多頁累計',()=>{
  const g=createParty([{name:'A',online:true},{name:'B',online:true}])
  const log=sessionLog()
  log.sample(g,0)
  log.progress(0,1200)
  log.progress(0,1100)
  log.progress(1,500)
  g.players[0].online=false
  log.presence(g,g.players[0],3200)
  g.players[0].online=true
  log.presence(g,g.players[0],3250)
  const result=log.report(g,8000)
  assert.deepEqual(result.events.map(e=>e.event),['offline','returned'])
  assert.equal(result.stages[0].presentationMs,2800)
})

test('主持人翻回前一頁、重新載入後繼續看，解說有效時間仍逐段累計',()=>{
  const g=createParty([{name:'A',online:true},{name:'B',online:true}])
  const log=sessionLog()
  log.sample(g,0)
  log.progress(0,4000)
  log.progress(1,2000)
  log.progress(0,1000)
  assert.equal(log.data.stages[0].presentationMs,7000)
  const resumed=sessionLog(JSON.parse(JSON.stringify(log.data)))
  resumed.progress(0,1500)
  assert.equal(resumed.report(g,9000).stages[0].presentationMs,8500)
})
