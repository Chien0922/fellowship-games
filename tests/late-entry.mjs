// node tests/late-entry.mjs http://127.0.0.1:4173/ --local-signal
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { acceptPrompts, simulateSignaling } from './signaling.mjs'

const base = process.argv.slice(2).find((arg) => arg !== '--local-signal') || 'http://127.0.0.1:4173/'
const local = process.argv.includes('--local-signal')
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const errors = []
async function open(url, phone = false) {
  const p = await browser.newPage({
    viewport: phone ? { width: 375, height: 740 } : { width: 1280, height: 720 },
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(local ? 15000 : 45000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('crash', () => errors.push('瀏覽器分頁當機'))
  if (!phone) await acceptPrompts(p)
  if (local) {
    await simulateSignaling(p)
    await p.addInitScript(() => {
      window.RTCPeerConnection = class extends RTCPeerConnection {
        constructor(config) {
          super({ ...config, iceServers: [] })
        }
      }
    })
  }
  await p.goto(url)
  return p
}

async function join(p, name, gender = 'f', rejection) {
  if (name) {
    await p.fill('[name=nick]', name)
    await p.selectOption('[name=gender]', gender)
  }
  await p.click('form button')
  await p.waitForSelector('#lobby, form[data-kind], #again')
  if (rejection) {
    assert.equal(await p.isVisible('#again'), true)
    assert.match(await p.innerText('h2'), rejection)
    return
  }
  if (await p.isVisible('#again')) assert.fail(await p.innerText('h2'))
}

try {
  const host = await open(base)
  await host.click('#host')
  const invitation = await host.getAttribute('.join a', 'href')
  const code = new URL(invitation).searchParams.get('room')
  const qr = await host.getAttribute('.join img', 'src')
  const online = (count) => host.getByText('在線 / Online ' + count, { exact: true }).waitFor()
  const received = (count) => host.getByText('已收 / Received ' + count, { exact: true }).waitFor()
  const advance = async (target) => {
    for (let i = 0; i < 100; i++) {
      if (await host.isVisible('#stage[data-kind=' + target + ']')) return
      await host.locator('#close, #reveal, #next').click()
    }
    assert.fail('未抵達 ' + target)
  }
  const [first, second] = await Promise.all([open(invitation, true), open(invitation, true)])
  await Promise.all([join(first, 'One'), join(second, 'Two', 'm')])
  await host.click('#start')
  await advance('cube')
  await first.fill('#value', '16')
  await online('2 / 2')
  await received('0 / 2')
  const seq = await host.getAttribute('#stage', 'data-seq')
  // Compare projected end times, allowing for rounding to whole seconds.
  const timer = () =>
    host.locator('#stage time').filter({ hasText: /\d+s/ }).evaluate((el) => {
      const left = Number.parseInt(el.textContent)
      return { left, end: performance.now() + left * 1000 }
    })
  const countdown = (to) =>
    host.waitForFunction((n) => Number.parseInt(document.querySelector('#stage time').textContent) <= n, to)
  const before = await timer()
  const late = await open(invitation, true)
  await countdown(before.left - 2)
  await join(late, 'Three')
  assert.match(await late.innerText('#late-wait'), /下一個完整回合/)
  await late.click('#language')
  assert.match(await late.innerText('#late-wait'), /next round/i)
  await late.click('#language')
  assert.equal(await late.locator('#submit, #value').count(), 0)
  await online('3 / 3')
  await received('0 / 2')
  assert.equal(await first.inputValue('#value'), '16')
  assert(await first.locator('#value').evaluate((el) => el === document.activeElement))
  assert((await host.innerText('#join-code')).includes(code))
  await host.click('#join-code')
  await host.waitForSelector('#join-qr')
  assert((await host.getAttribute('#join-qr', 'src')) === qr, '途中顯示的 QR 與大廳不同')
  assert.equal(await host.innerText('#pause'), '暫停')
  await countdown((await timer()).left - 1)
  assert.equal(await host.getAttribute('#stage', 'data-seq'), seq)
  assert(Math.abs((await timer()).end - before.end) < 1200, '本題倒數遭到重設')
  await host.keyboard.press('Escape')
  await host.waitForSelector('#join-qr', { state: 'hidden' })
  await first.click('#submit')
  await first.getByText(/已收到/).waitFor()
  await received('1 / 2')

  await host.click('#close')
  await host.click('#reveal')
  await host.click('#next')
  await late.waitForSelector('form[data-kind=cube][data-seq="' + (Number(seq) + 1) + '"] #value')
  await late.fill('#value', '14')
  await late.click('#submit')
  await late.getByText(/已收到/).waitFor()
  await received('1 / 3')
  console.log('第 3 人當題等待、下一題送達，原草稿、倒數與 QR 正常')

  await advance('rank')
  await online('3 / 3')
  await host.reload()
  await host.waitForSelector('#stage[data-kind=rank]')
  await online('3 / 3')
  assert((await host.innerText('#join-code')).includes(code))
  await host.click('#join-code')
  await host.waitForSelector('#join-qr')
  const fourth = await open(invitation, true)
  await join(fourth, 'Four', 'm')
  await online('4 / 4')
  assert(await host.isVisible('#join-qr'))
  assert.match(await host.innerText('#size option:checked'), /4–4人/)
  assert.equal(await host.locator('.places > div').count(), 4)
  assert.equal(await fourth.locator('.ranks > div').count(), 4)
  assert.equal(await host.locator('.places > div').filter({ hasText: 'Four' }).locator('strong').innerText(), '0')
  await host.click('#next')
  await host.waitForSelector('#stage[data-kind=teams]')
  assert.equal(await host.locator('#join-code, #join-qr').count(), 0)
  await fourth.getByText('你在 A 隊').waitFor()
  console.log('個人榜重整後同房回座，第 4 人零分加入並分隊')

  // Try another name from the same tab so the test never opens a fifth phone.
  await fourth.reload()
  await online('3 / 4')
  await join(fourth, 'Five', 'f', /已確認分隊，無法加入新玩家/)
  await fourth.reload()
  assert.equal(await fourth.inputValue('[name=nick]'), 'Four')
  await join(fourth)
  await fourth.getByText('你在 A 隊').waitFor()
  await online('4 / 4')
  for (const p of [host, first, second, late, fourth]) assert.equal(await p.isVisible('#warn'), false)
  assert.deepEqual(errors, [])
  console.log('確認分隊後拒絕新名字，原席回座 4 / 4，無頁面錯誤')
} finally {
  await Promise.all(browser.contexts().map((context) => context.close()))
  await browser.close()
}
