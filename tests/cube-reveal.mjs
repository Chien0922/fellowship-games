// Isolated fault tests with two players. The 22-seat wall-time run uses no mock clock.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { simulateSignaling } from './signaling.mjs'
const browser=await chromium.launch({args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const base=process.env.BASE_URL ?? 'http://127.0.0.1:4248/'
assert.equal(new URL(base).hostname,'127.0.0.1')
async function exercise(mode) {
  const pages=[], errors=[]
  const h=await browser.newPage({viewport:{width:1366,height:768}, reducedMotion:mode==='reduced'?'reduce':'no-preference'})
  pages.push(h)
  let release, requests=0
  const delayed=new Promise(resolve=>release=resolve)
  const tick=async ms=>{ await h.clock.fastForward(ms); await h.waitForTimeout(95) }
  try {
    h.setDefaultTimeout(8000)
    h.on('pageerror',e=>errors.push(e.message))
    await simulateSignaling(h)
    await h.addInitScript(()=>{window.wall=Date.now.bind(Date);window.networkTimer=window.setTimeout.bind(window)})
    await h.clock.install()
    await h.addInitScript(mode=>{
      Date.now=window.wall
      const timer=window.setTimeout
      window.setTimeout=(fn,ms,...args)=>(ms===180000?window.networkTimer:timer)(fn,ms,...args)
      if (mode==='muted') sessionStorage.setItem('night-muted','1')
    },mode)
    if (['delay','failure'].includes(mode)) await h.route('**/audio/zh4.mp3',async route=>{
      requests++
      if (mode==='failure') return route.fulfill({status:503})
      await delayed
      await route.continue()
    })
    await h.goto(base)
    await h.click('#host')
    const url=await h.getAttribute('.join a','href')
    for (const name of ['P1','P2']) {
      const p=await browser.newPage({viewport:{width:375,height:740}})
      pages.push(p)
      await simulateSignaling(p)
      await p.goto(url)
      await p.fill('[name=nick]',name)
      await p.selectOption('[name=gender]','m')
      await p.click('form .cta')
      await p.waitForSelector('#lobby')
    }
    await h.click('#start')
    let count=0
    for(let i=0;i<95 && count<6;i++) {
      const s=await h.evaluate(()=>({...document.querySelector('#stage').dataset}))
      if(s.kind==='cube' && s.phase==='result') {
        const {heights,key}=await h.evaluate(()=>{
          const g=JSON.parse(sessionStorage.getItem('chosen-night-host-v1')).game
          return g.plan[g.pos]
        })
        const layers=Array.from({length:Math.max(...heights)},(_,i)=>heights.filter(n=>n>i).length)
        assert.equal(layers.reduce((a,b)=>a+b),key)
        assert.ok((await h.innerText('#total-cubes')).includes(String(key)))
        await tick(1550)
        assert.equal(await h.isDisabled('#next'),true)
        await h.evaluate(()=>document.activeElement.blur())
        await h.keyboard.press('Space')
        await h.keyboard.press('Space')
        assert.equal(await h.getAttribute('#stage','data-seq'),s.seq)
        if (mode==='hidden') {
          await h.evaluate(()=>{
            Object.defineProperty(document,'hidden',{value:true,configurable:true})
            document.dispatchEvent(new Event('visibilitychange'))
          })
          await tick(16000)
          assert.equal(await h.getAttribute('#stage','data-seq'),s.seq)
          await h.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))})
        }
        await tick(1000*(layers.length-1))
        assert.equal(await h.innerText('#total-cubes'),layers.join(' + ')+' = '+key)
        assert.equal(await h.locator('#layers li').count(),layers.length)
        assert.equal(await h.isDisabled('#next'),true)
        assert.ok(await h.evaluate(()=>document.querySelector('#total-cubes').getBoundingClientRect().bottom<=document.querySelector('#stage').getBoundingClientRect().bottom))
        count++
      }
      await tick(s.phase==='play' && s.brief==='false'?65000:35000)
    }
    assert.equal(count,6)
    if (mode==='delay') assert.ok(requests>=1)
    if (mode==='failure') assert.equal(requests,3)
    if (mode==='muted') assert.equal(await h.getAttribute('#sound','aria-pressed'),'false')
    assert.deepEqual(errors,[])
    console.log('OK',mode,count)
  } finally {
    release()
    await h.waitForTimeout(200)
    await Promise.all(pages.map(p=>p.close()))
  }
}
try {
  for(const mode of ['delay','failure','muted','reduced','hidden']) await exercise(mode)
} finally {await browser.close()}
