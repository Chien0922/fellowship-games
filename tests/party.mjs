import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
await mkdir('output',{recursive:true})
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:4173/'
const browser=await chromium.launch(process.env.CHANNEL?{channel:process.env.CHANNEL}:{})
const errors=[]
async function visit(url,width=390,height=844){
  const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
  p.setDefaultTimeout(28000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await p.goto(url)
  await p.waitForSelector('main button')
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  return p
}
let host
try{
  host=await visit(base,1366,820)
  await host.screenshot({path:'output/desktop.png'})
  const m=await visit(base)
  await m.screenshot({path:'output/phone.png'})
  console.log('home ok');await host.click('#host')
  await host.waitForSelector('code')
  console.log('host ready');const href=await host.locator('main a').getAttribute('href')
  await host.selectOption('select','short')
  const p=await visit(href,360,780)
  await m.click('#join')
  await m.fill('[name=room]',await host.locator('code').innerText())
  for(const [page,name] of [[p,'藍鯨'],[m,'飛魚']]){
    console.log('joining',name);await page.fill('[name=nick]',name);await page.click('form button')

    await page.waitForSelector('main h2:has-text("歡迎登島")')
  }
  await host.click('#start')
  const kinds=['wish','count','watch','memory','choice','math','budget','paint','guess','quiz','quiz','light']
  for(const [idx,kind] of kinds.entries()){
    console.log('testing',kind);await host.waitForSelector('[data-phase=play][data-index="'+idx+'"]')
    for (const page of [p,m]){
      await page.waitForSelector('[data-phase=play][data-index="'+idx+'"]')
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(kind==='watch')continue
      if(kind==='paint'){
        const box=await page.locator('canvas').boundingBox()
        await page.mouse.move(box.x+55,box.y+40);await page.mouse.down();await page.mouse.move(box.x+110,box.y+95,{steps:12});await page.mouse.up()
      }else if(kind==='budget'||kind==='count')await page.fill('input','18')
      else if(kind==='math')for(let i=0;i<3;i++)await page.locator('.tiles button').nth(i).click()
      else await page.locator('#answer button').nth(page===p?0:1).click()
      await page.click('#submit')
      await page.getByText('已收到，等待揭曉。').waitFor()
    }
    if(kind==='wish'){
      await m.reload()
      await m.click('form button')
      await m.getByText('已收到，等待揭曉。').waitFor()
      console.log('rejoin ok')
    }
    if(kind!=='watch')await host.getByText('收件 2 / 2').waitFor()
    await host.click('#proceed')
    await host.waitForSelector('[data-phase=result][data-index="'+idx+'"] .note')
    await host.click('#proceed')
    console.log(idx,kind,'ok')
  }
  for(const page of [host,p,m]){
    await page.waitForSelector('#final')
    assert.equal(await page.locator('#final .name').count(),2)
  }
  assert.deepEqual(errors,[])
  console.log('PASS 1 host + 2 players, 12 phases, same-tab reconnection, 3 finals')
} catch(e) {
  for (const ctx of browser.contexts())for(const p of ctx.pages())console.error((await p.locator('main').innerText()).slice(0,140).replace(/[A-Z2-9]{6}/g,'******'))
  throw e
} finally{await browser.close()}
