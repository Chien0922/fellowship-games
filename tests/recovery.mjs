// Local browser profiles and the real room router, never a public WebSocket.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { simulateSignaling, acceptPrompts, fromMenu, openAt } from './signaling.mjs'

const base = process.env.BASE_URL || 'http://127.0.0.1:4196/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
after(() => browser.close())

async function setup(t) {
  const contexts = new Set(), errors = []
  t.after(async () => {
    await Promise.all([...contexts].map(c => c.close()))
    assert.deepEqual(errors, [])
  })
  async function page(width = 375, tab) {
    const context = tab?.context() ?? await browser.newContext()
    contexts.add(context)
    const p = await context.newPage()
    p.setDefaultTimeout(10000)
    await p.setViewportSize({ width, height: width > 500 ? 768 : 600 })
    p.on('pageerror', e => errors.push(e.message))
    await acceptPrompts(p)
    await simulateSignaling(p)
    await p.addInitScript(() => {
      window.WebSocket = class extends WebSocket {
        constructor(...args) {
          super(...args)
          window.lastSocket = this
        }
      }
    })
    return p
  }
  const host = await page(1366)
  await host.goto(base)
  await host.click('#host')
  const url = await host.getAttribute('.join a', 'href')
  async function phone(name, action = 'join', tab) {
    const p = await page(375, tab)
    await p.goto(url)
    await p.fill('[name=nick]', name)
    if (action === 'recover') await p.click('#recover')
    else {
      await p.selectOption('[name=gender]', 'f')
      await p.click('form .cta')
      await p.waitForSelector(action === 'join' ? '#lobby' : '#again')
    }
    return p
  }
  const offline = async p => {
    await p.goto('about:blank')
    await host.waitForFunction(() => JSON.parse(sessionStorage.getItem('chosen-night-host-v1')).players.some(p => !p.online))
  }
  return { host, phone, offline, url }
}
async function approve(host, phone) {
  const digits = await phone.innerText('#pairCode')
  await host.waitForSelector('#seatAlert')
  assert.equal(await host.isVisible('#menu'), false)
  assert.match(await host.innerText('#seatAlert'), /待回座 · [1-9]/)
  await host.click('#seatAlert')
  assert.equal(await host.getAttribute('#pairInput', 'type'), 'password')
  await host.fill('#pairInput', digits)
  assert.equal((await host.innerText('body')).includes(digits), false)
  await host.click('#approveSeat')
  await host.getByText('已核准回座').waitFor()
  await host.click('dialog.recovery header button')
}

test('同名新分頁不能接管在線席，原分頁重整可回，離線後核准一人並撤銷原憑證', async t => {
  const { host, phone, offline, url } = await setup(t)
  const original = await phone('<Lee>')
  await original.reload()
  await original.click('form .cta')
  await original.waitForSelector('#lobby')
  const other = await phone('<Lee>', 'duplicate', original)
  assert.match(await other.innerText('#app'), /暱稱是否重複/)
  assert.equal(await other.locator('#recover').count(), 1, '同名遭拒後缺少取回原座位入口')
  await other.click('#recover')
  await other.getByText(/等原座位離線/).waitFor()
  await offline(original)
  await other.click('#recover')
  await other.waitForSelector('#pairCode')
  const replacement = await phone('<Lee>', 'recover')
  await approve(host, replacement)
  await replacement.waitForSelector('#lobby')
  await other.waitForSelector('#again')
  await original.goto(url)
  await original.click('form .cta')
  await original.waitForSelector('#again')
  assert.match(await original.innerText('#app'), /暱稱是否重複/)
  await replacement.reload()
  await replacement.click('form .cta')
  await replacement.waitForSelector('#lobby')
  await host.getByText(/1 人已加入/).waitFor()
  assert.doesNotMatch(await host.innerText('.join'), /待回座/)
  await host.reload()
  await host.getByText(/1 人已加入/).waitFor()
  await original.click('#again')
  await original.click('form .cta')
  await original.waitForSelector('#again')
})

test('主持人輸錯、拒絕、休眠過期、原席先回來、排除後申請都無法接管', async t => {
  const { host, phone, offline, url } = await setup(t)
  const original = await phone('P1')
  await phone('P2')
  await phone('P3')
  await offline(original)
  const p = await phone('P1', 'recover')
  const digits = await p.innerText('#pairCode')
  await fromMenu(host, '#manageSeats')
  await host.fill('#pairInput', digits === '000000' ? '111111' : '000000')
  await host.click('#approveSeat')
  await host.getByText(/配對碼不符/).waitFor()
  await host.click('#denySeat')
  await p.getByText(/主持人已拒絕/).waitFor()
  await p.click('#recover')
  await host.fill('#pairInput', await p.innerText('#pairCode'))
  await host.evaluate(() => { const now = Date.now; Date.now = () => now() + 91000 })
  await host.click('#approveSeat')
  await p.getByText(/已過期/).waitFor()
  await p.click('#recover')
  await p.waitForSelector('#pairCode')
  await original.goto(url)
  await original.click('form .cta')
  await original.waitForSelector('#lobby')
  await p.getByText(/等原座位離線/).waitFor()
  await host.click('dialog.recovery header button')
  await offline(original)
  await p.click('#recover')
  await p.waitForSelector('#pairCode')
  await host.click('#start')
  await host.waitForSelector('#stage[data-kind]')
  await p.waitForSelector('#again')
  await p.click('#recover')
  await p.getByText(/已被排除/).waitFor()
  assert.equal(await p.locator('#recover').count(), 0)
})

test('分隊後換裝置回到原棒，保留已交答案、隊伍、非零分數及收件紀錄，切換網路可自動重連', async t => {
  const { host, phone, offline } = await setup(t)
  const players = [await phone('P1'), await phone('P2')]
  await host.click('#start')
  await openAt(host, 'side')
  const right = await host.evaluate(() => {
    const { game } = JSON.parse(sessionStorage.getItem('chosen-night-host-v1'))
    return game.plan[game.pos].key
  })
  for (const p of players) {
    await p.click('[data-i="' + right + '"]')
    await p.click('#submit')
    await p.getByText(/已收到/).waitFor()
  }
  await openAt(host, 'bible')
  const snapshot = () => host.evaluate(() => {
    const { game, players } = JSON.parse(sessionStorage.getItem('chosen-night-host-v1'))
    return {
      roster: players.map(p => [p.name, p.team, p.score]),
      teams: game.teams.map(t => [t.sender, t.queue]),
      answers: game.answers.entriesOfMap, receipts: game.receipts.entriesOfMap,
    }
  })
  const active = await Promise.race(players.map(async p => { await p.waitForSelector('form[data-kind=bible] [data-i]'); return p }))
  await active.click('[data-i="0"]')
  await active.click('#submit')
  await active.getByText(/已收到/).waitFor()
  const before = await snapshot()
  assert.equal(before.answers.length, 1)
  assert(before.roster.every(([, team, score]) => team === 0 && score > 0))
  await offline(active)
  const next = await phone('P' + (players.indexOf(active) + 1), 'recover')
  await approve(host, next)
  await next.getByText(/已收到/).waitFor()
  assert.equal(await next.locator('#submit').count(), 0)
  await next.evaluate(() => {
    window.previous = window.lastSocket
    window.previous.close()
    window.dispatchEvent(new Event('online'))
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await next.waitForFunction(() => window.previous !== window.lastSocket && window.lastSocket.readyState === 1 && document.querySelector('#warn').hidden)
  await next.getByText(/已收到/).waitFor()
  assert.deepEqual(await snapshot(), before)
})
