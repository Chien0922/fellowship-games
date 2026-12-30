import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const port = Number(process.argv[2] || 4310)
assert([4310, 4320].includes(port))
await mkdir('output', { recursive:true })
const b=await chromium.launch({channel:'chromium'})
const p=await b.newPage({viewport:{width:1470,height:897}})
p.setDefaultTimeout(10000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
const shot=async name=>{await p.waitForTimeout(1300);await p.screenshot({path:'output/'+port+'-'+name+'.png'})}
await p.addInitScript(()=>{
  window.cues = { glass:0, paper:0 }
  const ramp = AudioParam.prototype.exponentialRampToValueAtTime
  AudioParam.prototype.exponentialRampToValueAtTime = function(value, time) {
    if (value === 620 || value === 1090 || value === 489) window.cues.glass++
    if (value === 3600 || value === 2200 || value === 2400) window.cues.paper++
    return ramp.call(this, value, time)
  }
})
try{
await p.goto('http://127.0.0.1:'+port+'/compare')
const [h,a,c]=[0,1,2].map(i=>p.frameLocator('iframe').nth(i))
await h.locator('#host').waitFor()
const hostFrame = p.frames().find(f=>f.url()==='http://127.0.0.1:'+port+'/')
const moving = await hostFrame.evaluate(()=>document.getAnimations().map(a=>a.animationName))
assert(moving.includes(port===4310?'orbit':'pt-glide'))
await shot('home')
await h.locator('#host').click()
await a.locator('form .cta').waitFor()
await p.waitForFunction(()=>document.querySelector('p').hidden)
await shot('join')
for(const [i,f] of [a,c].entries()){
 await p.locator('nav button').nth(i).click()
 console.log('player',await f.locator('[name=nick]').inputValue(),await f.locator('[name=gender]').inputValue())
 await f.locator('form .cta').click()
 await f.locator('#lobby').waitFor()
}
await shot('lobby')
await h.locator('#start').click()
await p.waitForTimeout(3000)
await shot('intro')
async function push(id){
 await h.locator('#'+id).click()
 if(await h.locator('#askYes').isVisible()) await h.locator('#askYes').click()
}
await push('close')
await h.locator('#next').waitFor()
await p.waitForTimeout(800)
await shot('bill')
await push('next')
await h.locator('#open').waitFor()
await shot('teach')
await push('open')
await h.locator('#close').waitFor()
const reading = await h.locator('.passage .reading').allTextContents()
for(const [i,f] of [a,c].entries()){
 await p.locator('nav button').nth(i).click()
 await f.locator('[data-i="0"]').click()
 assert.deepEqual(await f.locator('.reading').allTextContents(),reading)
 if(i===1)await shot('question')
 await f.locator('#submit').click()
}
assert(reading.every(text=>text.length>0))
assert.equal(await h.locator('.pt-wipe').count(),0)
await h.getByText(/Received\s*2\s*\/\s*2/).first().waitFor()
await push('close')
await push('reveal')
await h.locator('.verdict').waitFor()
await p.waitForTimeout(1800)
await shot('answer')
const cues = await hostFrame.evaluate(()=>window.cues)
console.log('Web Audio',cues)
assert(cues[port===4310?'glass':'paper']>0)
assert.deepEqual(errors,[])
console.log('PASS 2/2, reveal, zero page errors')
}finally{console.log(errors);await b.close()}
