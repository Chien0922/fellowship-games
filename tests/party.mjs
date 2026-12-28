// Run separately from the full game. Each page has its own session storage.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base = process.argv[2] || 'http://127.0.0.1:4196/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const errors = []
async function open(width = 1366) {
  const p = await browser.newPage({ viewport: { width, height: 720 } })
  p.on('pageerror', (e) => errors.push(e.message))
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
  await p.click('form button')
  return p
}
try {
  const a = await room(),
    b = await room()
  assert.notEqual(a.code, b.code)
  const upload = (data) =>
    a.host
      .locator('#file')
      .setInputFiles({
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
  await a.host.getByText('私人題包 1').waitFor()
  assert.equal(await b.host.locator('#pack').innerText(), '私人題包 0')
  const m = await join(a.code, 'Guest', 320)
  await m.waitForSelector('#lobby')
  assert(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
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
  await late.waitForSelector('#again')
  await m.reload()
  await m.click('form button')
  await m.waitForSelector('form[data-kind]')
  assert(
    (await a.host.locator('.strip').count()) === 0 ||
      (await a.host.locator('.strip').innerText()).includes('2 / 2'),
  )
  assert.deepEqual(errors, [])
  console.log(
    'PASS: two rooms, private pack validation and isolation, QR, one-player guard, duplicate, blocked storage, late join, original seat',
  )
} finally {
  await browser.close()
}
