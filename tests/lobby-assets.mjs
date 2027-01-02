// Host the built game locally and delay scene downloads past the old opening deadline.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { simulateSignaling } from './signaling.mjs'

const url = process.env.BASE_URL || 'http://127.0.0.1:4248/'
assert.equal(new URL(url).hostname, '127.0.0.1')
const browser = await chromium.launch()
const errors = []
const tab = async () => {
  const p = await browser.newPage()
  p.setDefaultTimeout(7000)
  p.on('pageerror',e=>errors.push(e.message))
  await simulateSignaling(p)
  return p
}
try {
  const host = await tab()
  let delayed, release, images = 0, audio = 0, blocked = true
  const gate = new Promise(resolve=>{ release = resolve })
  await host.route('**/art/s*.jpg*', async route=>{
    delayed ??= route.request().url()
    images++
    await gate
    if (blocked && route.request().url() === delayed) return route.fulfill({status:503})
    return route.continue()
  })
  await host.route('**/audio/cues.mp3*', route=>++audio === 1 ? route.abort() : route.continue())
  await host.goto(url)
  await host.click('#host')
  await host.waitForSelector('code')
  const href = await host.locator('.join a').getAttribute('href')
  const phone = await tab()
  await phone.goto(href)
  await phone.fill('[name=nick]', '測試')
  await phone.selectOption('[name=gender]', 'f')
  await phone.click('form .cta')
  await phone.waitForSelector('#lobby')
  await host.waitForFunction(()=>document.querySelector('.join')?.innerText.includes('1 人已加入'))
  const room = await host.locator('code').innerText()
  assert.ok(images>0)
  console.log('OK host and player joined before any image completed')
  await host.waitForTimeout(12500)
  assert.equal(await host.locator('code').innerText(),room)
  assert.match(await host.locator('#mediaStatus').innerText(),/圖片 0\/10/)
  release()
  await host.waitForSelector('#retryMedia:visible',{timeout:18000})
  assert.equal(audio,2)
  assert.equal(images,12)
  assert.match(await host.innerText('#preload'),/場景圖片/)
  assert.match(await host.innerText('#preload'),/尚未開放.*剩 [1-9]\d* 項/)
  assert.match(await host.innerText('#mediaStatus'),/^\d{1,2}%/)
  assert.match(await host.locator('#mediaStatus').innerText(),/圖片 9\/10/)
  blocked = false
  await host.click('#retryMedia')
  await host.waitForFunction(()=>document.querySelector('#mediaStatus')?.textContent.includes('圖片 10/10'))
  assert.equal(images,13)
  assert.equal(await host.locator('code').innerText(),room)
  assert.ok(await phone.locator('#lobby').isVisible())
  assert.deepEqual(errors,[])
  console.log('OK delayed scenes, automatic audio/image retries, manual retry without losing guest')
} finally { await browser.close() }
