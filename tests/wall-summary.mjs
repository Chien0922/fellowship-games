// Audit the completed run without restarting the game or replaying any audio.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import clips from '../src/audio/zh.json' with { type:'json' }

const folder='output/playwright/22-wall/'
const load=async name=>JSON.parse(await readFile(folder+name+'.json','utf8'))
const rows=(await readFile(folder+'timing.jsonl','utf8')).trim().split('\n').map(line=>JSON.parse(line))
const stages=rows.filter(r=>r.tag)
const sends=rows.filter(r=>r.submitted)
const report=await load('report')
const results=await load('results')
const audio=await load('playback')
const wall=stages.at(-1).ms-stages[0].ms
assert.equal(stages[0].tag,'order-explain')
assert.equal(stages.at(-1).tag,'end-end')
assert.ok(Math.abs(wall-report.elapsedMs)<15000)
assert.equal(report.rounds.length,43)
assert.equal(results.seats,22)
assert.equal(results.sent,841)
assert.equal(sends.reduce((n,e)=>n+e.submitted.length,0),results.sent)
assert.deepEqual(results.problems,[])
assert.equal(report.scores.length,22)
assert.equal(report.teamScores.length,5)
for(const p of report.scores) {
  const total=report.rounds.reduce((sum,r)=>sum+r.points[['guess','art','bible'].includes(r.kind)?p.team:p.player],0)
  assert.equal(Math.round(total*100)/100,p.total)
}

// The voice pack includes 150 ms of silence after each clip, including the last.
const lengths=[]
for(const [bank,start,duration] of Object.values(clips))
  lengths[bank]=Math.max(lengths[bank] ?? 0,start+duration+.15)
let matched=0
const waits=[]
for (const [index,s] of stages.entries()) {
  for(const [bank,start,duration] of s.expected) {
    const i=audio.findIndex(a=>a.running && a.seq===s.seq && Math.abs(a.length-lengths[bank])<.04 &&
      Math.abs(a.offset-start)<.5 && Math.abs(a.offset+a.duration-start-duration)<.015)
    assert.ok(i>=0,'Missing narration: '+s.tag+' #'+s.seq)
    audio.splice(i,1)
    matched++
  }
  if (['paint-play','guess-play'].includes(s.tag)) {
    const last=sends.find(r=>r.seq===s.seq)
    waits.push(stages[index+1].ms-last.ms)
  }
}
assert.equal(waits.length,24)
assert.ok(waits.every(ms=>ms>=2700 && ms<4500))
assert.ok(matched>100)
console.log({wallMs:wall,expectedVoiceMatches:matched,submissions:results.sent,
  handoffs:waits.length,minWaitMs:Math.min(...waits),maxWaitMs:Math.max(...waits)})
