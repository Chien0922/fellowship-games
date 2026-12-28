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
  host.on('dialog',d=>d.accept())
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
  const code=await host.locator('code').innerText()
  await host.reload()
  await host.getByText('集合中　2 人').waitFor()
  assert.equal(await host.locator('code').innerText(),code)
  assert.equal(await host.locator('select').inputValue(),'short')
  console.log('host reload in lobby ok')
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
        assert(box)
        await page.mouse.move(box.x+55,box.y+40);await page.mouse.down();await page.mouse.move(box.x+110,box.y+95,{steps:12});await page.mouse.up()
      }else if(kind==='budget'||kind==='count')await page.fill('input','18')
      else if(kind==='math')for(let i=0;i<3;i++)await page.locator('.tiles button').nth(i).click()
      else await page.locator('#answer button').nth(page===p?0:1).click()
      if(kind==='paint'&&page===m){
        // 藍鯨已交、飛魚還在畫，主持人重新整理。草稿要留著，已交的不能重交。
        await host.reload()
        await host.getByText('收件 1 / 2').waitFor()
        await m.waitForSelector('#lost',{state:'hidden'})
        assert(await m.locator('#submit').isEnabled())
        await p.getByText('已收到，等待揭曉。').waitFor()
        console.log('host reload while drawing ok')
      }
      if(kind==='math'&&page===m){
        // 主持人離開期間送出的作答，從首頁回到房間後要自動補送。
        await host.goto('about:blank')
        await m.waitForSelector('#lost:visible')
        await m.click('#submit')
        await m.getByText('連線恢復後會自動送出。').waitFor()
        await host.goto(base)
        await host.click('#resume')
      }else await page.click('#submit')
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
    if(kind==='guess'){
      const scores=await host.locator('.name b').allInnerTexts()
      await host.reload()
      await host.waitForSelector('[data-phase=result][data-index="'+idx+'"] .note')
      assert.deepEqual(await host.locator('.name b').allInnerTexts(),scores)
      console.log('host reload on result ok')
    }
    await host.click('#proceed')
    console.log(idx,kind,'ok')
  }
  for(const page of [host,p,m]){
    await page.waitForSelector('#final')
    assert.equal(await page.locator('#final .name').count(),2)
  }
  const finals=await host.locator('#final .name').allInnerTexts()
  await host.reload()
  await host.waitForSelector('#final')
  assert.deepEqual(await host.locator('#final .name').allInnerTexts(),finals)
  assert.deepEqual(errors,[])
  console.log('PASS 1 host + 2 players, 12 phases, same-tab reconnection, host reloads, 3 finals')
} catch(e) {
  for (const ctx of browser.contexts())for(const p of ctx.pages())console.error((await p.locator('main').innerText()).slice(0,140).replace(/[A-Z2-9]{6}/g,'******'))
  throw e
} finally{await browser.close()}
