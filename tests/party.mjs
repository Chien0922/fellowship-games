// Run separately from the full game. Each page has its own session storage.
import { simulateSignaling, acceptPrompts } from './signaling.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const local = process.argv.includes('--local-signal')
const base = process.argv[2] || 'http://127.0.0.1:4196/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const errors = []
async function open(width = 1366) {
  const p = await browser.newPage({ viewport: { width, height: 720 } })
  p.on('pageerror', (e) => errors.push(e.message))
  if (local) await simulateSignaling(p, width === 320 ? 1 : 0)
  await acceptPrompts(p)
  await p.goto(base)
  return p
}
async function room() {
  const host = await open()
  await host.click('#host')
  const code = await host.locator('code').innerText()
  assert.equal(new URL(await host.locator('a').getAttribute('href')).searchParams.get('room'), code)
  assert(await host.locator('.qr').evaluate((el) => el.naturalWidth > 0))
  return { host, code }
}
async function join(code, nick, width, block = false) {
  const p = await open(width)
  if (block)
    await p.evaluate(() =>
      Object.defineProperty(Storage.prototype, 'setItem', {
        value() {
          throw Error('disabled')
        },
      }),
    )
  await p.fill('[name=room]', code)
  await p.fill('[name=nick]', nick)
  await p.selectOption('select', 'f')
  await p.click('form .cta')
  return p
}
try {
  const a = await room(),
    b = await room()
  assert.notEqual(a.code, b.code)
  const upload = (data) =>
    a.host.locator('#file').setInputFiles({
      name: 'sample.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await upload([{ question: ['無英文'] }])
  await a.host
    .locator('#warn')
    .getByText(/題包未採用/)
    .waitFor()
  assert.equal(await a.host.locator('#pack').innerText(), '私人題包 0')
  const question = {
    question: ['哪個首字母較常見？', 'Which initial is more common?'],
    choices: [
      ['J', 'J'],
      ['K', 'K'],
    ],
    explanation: ['5 比 3', 'Five to three'],
    source: ['虛構', 'Fictional sample'],
  }
  await upload([question])
  await a.host.getByText('私人題包 1').waitFor({ state: 'attached' })
  assert.equal(await b.host.locator('#pack').innerText(), '私人題包 0')
  const m = await join(a.code, 'Guest', 320)
  await m.waitForSelector('#lobby,#again')
  assert.equal(await m.locator('#again').count(), 0, '首輪配對斷線後應自動入房')
  await a.host.reload()
  await a.host.getByText('私人題包 1').waitFor({ state: 'attached' })
  assert.equal(await a.host.locator('code').innerText(), a.code)
  await a.host.getByText(/1 人已加入/).waitFor()
  assert(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  // Reactions float over the projector, one at a time per player, and can be switched off.
  await m.evaluate(() => {
    for (let i = 0; i < 6; i++) document.querySelector('[data-cheer="0"]').click()
  })
  await a.host.locator('#cheers div').first().waitFor()
  assert.match(await a.host.locator('#cheers div').first().textContent(), /^👏/)
  assert.equal(await a.host.locator('#cheers div').count(), 1)
  assert(await a.host.isDisabled('#start'))
  assert((await b.host.locator('.join').innerText()).includes('0 人'))
  const impersonator = await join(a.code, 'GUEST', 360)
  await impersonator.waitForSelector('#again')
  const other = await join(a.code, 'Demo', 430, true)
  await other.waitForSelector('#lobby')
  assert((await other.locator('#warn').innerText()).includes('Storage'))
  await a.host.click('#start')
  await m.waitForSelector('[data-kind=intro]')
  const late = await join(a.code, 'Late', 390)
  await late.waitForSelector('form[data-kind=intro]')
  await m.reload()
  await m.click('form .cta')
  await m.waitForSelector('form[data-kind]')
  assert(
    (await a.host.locator('.strip').count()) === 0 ||
      (await a.host.locator('.strip').innerText()).includes('3 / 3'),
  )
  if (await a.host.isVisible('#close')) await a.host.click('#close')
  await a.host.click('#next')
  await a.host.click('#open')
  await m.click('[data-i]')
  await a.host.goto('about:blank')
  await m.getByText(/保留本頁自動重試/).waitFor()
  await m.click('#submit')
  await m.getByText(/連回後自動送出/).waitFor()
  await a.host.goto(base)
  await a.host.click('#resume')
  await a.host.getByText('在線 / Online 3 / 3', { exact: true }).waitFor()
  await m.getByText(/主持人暫停中/).waitFor()
  await a.host.click('#pause')
  await m.getByText(/已收到/).waitFor()
  await a.host.getByText('已收 / Received 1 / 3', { exact: true }).waitFor()
  await a.host.click('#close')
  await a.host.reload()
  await a.host.waitForSelector('#stage[data-phase=sealed]')
  assert.equal(await a.host.locator('#pause').count(), 0)
  await a.host.click('#reveal')
  await a.host.waitForSelector('#stage[data-phase=result]')
  await a.host.reload()
  await a.host.waitForSelector('#stage[data-phase=result]')
  await a.host.getByText('在線 / Online 3 / 3', { exact: true }).waitFor()
  assert.equal(await m.evaluate(() => sessionStorage.getItem('chosen-night-host-v1')), null)
  console.log('PASS: room restore, disconnected submit, paused clock, sealed round and result')
  if (local) {
    // A copied tab inherits the original seat. Only the new connection may continue.
    const popup = m.waitForEvent('popup')
    await m.evaluate(() => {
      window.open('about:blank', 'copy')
    })
    const copy = await popup
    await simulateSignaling(copy)
    await copy.goto(m.url())
    await copy.click('form .cta')
    await copy.waitForSelector('form[data-phase=result]')
    await m.getByText('已從另一個分頁回座').waitFor()
    await a.host.click('#next')
    for (let i = 0; i < 4; i++) {
      await a.host.waitForSelector('#stage[data-kind=side][data-phase=play]')
      await a.host.click('#close')
      await a.host.click('#reveal')
      await a.host.click('#next')
    }
    // The scoreboard closes the first chapter.
    await a.host.waitForSelector('#stage[data-kind=board]')
    await a.host.click('#next')
    await a.host.waitForSelector('#stage[data-kind=scene][data-scene=solo][data-phase=play]')
    await copy.locator('form[data-kind=intro][data-phase=play]').getByText(/個人戰|Solo round/).waitFor()
    assert.equal(await copy.locator('#submit').count(), 0)
    await a.host.click('#close')
    await a.host.waitForSelector('#stage[data-kind=scene][data-phase=result]')
    await a.host.click('#next')
    await a.host.click('#open')
    await copy.waitForSelector('[data-kind=cube]')
    await copy.fill('#value', '21')
    await copy.click('#submit')
    await copy.getByText(/已收到/).waitFor()
    await a.host.getByText('已收 / Received 1 / 3', { exact: true }).waitFor()
    assert.equal(await m.locator('#submit').count(), 0)
    await b.host.evaluate(() =>
      Object.defineProperty(Storage.prototype, 'setItem', {
        value() {
          throw Error('quota')
        },
      }),
    )
    await b.host
      .locator('#file')
      .setInputFiles({
        name: 'test.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify([question])),
      })
    await b.host.getByText(/無法暫存本場/).waitFor()
    assert(await b.host.evaluate(() => sessionStorage.getItem('chosen-night-host-v1') === null))
    console.log('PASS: copied tab takes over, unavailable storage clears stale checkpoint')
  }
  assert.deepEqual(errors, [])
  console.log(
    'PASS: two rooms, private pack validation and isolation, QR, one-player guard, duplicate, blocked storage, late join, original seat',
  )
} finally {
  await browser.close()
}
