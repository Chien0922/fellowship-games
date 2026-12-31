// Exercise WebSocket routes with the in-process relay fixture, never a public room.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { test, after } from 'node:test'
import { simulateSignaling, acceptPrompts, socketCount, onlinePeers, fromMenu, openAt } from './signaling.mjs'

const base = process.env.BASE_URL || 'http://127.0.0.1:4196/'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
after(() => browser.close())

async function room(t, offerFault) {
  const context = await browser.newContext()
  const errors = []
  const phones = []
  t.after(async () => {
    await Promise.all(phones.map((p) => p.close()))
    await context.close()
    assert.deepEqual(errors, [])
  })
  async function open(width) {
    // Each phone has an independent browser profile and foreground tab.
    const p = width === 390 ? await browser.newPage() : await context.newPage()
    if (width === 390) phones.push(p)
    p.setDefaultTimeout(12000)
    await p.setViewportSize({ width, height: 780 })
    p.on('pageerror', (e) => errors.push(e.message))
    await acceptPrompts(p)
    await simulateSignaling(p, 0, offerFault)
    await p.addInitScript(() => {
      window.links = []
      window.WebSocket = class extends WebSocket {
        constructor(...options) {
          super(...options)
          window.links.push(this)
        }
      }
    })
    return p
  }
  const host = await open(1366)
  await host.addInitScript(() => {
    // Simulate a renderer disappearing before it can run its last save.
    window.addEventListener(
      'pagehide',
      (e) => {
        if (window.skipSave) e.stopImmediatePropagation()
      },
      true,
    )
    const send = WebSocket.prototype.send
    let first
    WebSocket.prototype.send = function (data) {
      const [type, id] = JSON.parse(data)
      if (type === 'data') first ??= id
      if (window.loseReplies && type === 'data' && first === id) {
        window.dropped = true
        return
      }
      return send.call(this, data)
    }
  })
  await host.goto(base)
  await host.click('#host')
  const invitation = await host.locator('.join a').getAttribute('href')
  async function join(name, target = '#lobby') {
    const p = await open(390)
    await p.goto(invitation)
    await p.fill('[name=nick]', name)
    await p.selectOption('[name=gender]', 'f')
    await p.click('form .cta')
    await p.waitForSelector(target)
    return p
  }
  async function play() {
    const a = await join('One')
    const b = await join('Two')
    await host.click('#start')
    await openAt(host, 'side')
    for (const p of [a, b]) await p.waitForSelector('form[data-kind=side]')
    return a
  }
  return { host, play, open, join }
}

test('首次入房未收到回覆就重整，原分頁可取回同一席', async (t) => {
  const { host, open } = await room(t)
  const p = await open(390)
  await host.evaluate(() => { window.loseReplies = true })
  await p.goto(await host.locator('.join a').getAttribute('href'))
  const enter = async () => {
    await p.fill('[name=nick]', 'Retry')
    await p.selectOption('[name=gender]', 'm')
    await p.click('form .cta')
  }
  await enter()
  await host.getByText(/1 人已加入/).waitFor()
  await host.waitForFunction(() => window.dropped)
  await p.reload()
  await host.evaluate(() => { window.loseReplies = false })
  await enter()
  await p.waitForSelector('#lobby,#again')
  assert.equal(await p.locator('#again').count(), 0, '原分頁被誤判為重複暱稱')
  await host.getByText(/1 人已加入/).waitFor()
  assert.doesNotMatch(await host.innerText('.join'), /待回座/)
})

test('大廳滿 40 席時，拒絕新人並保留離線玩家的回座資格', async (t) => {
  const { host, join, open } = await room(t)
  const first = await join('Original')
  const invitation = first.url()
  await first.goto('about:blank')
  await host.getByText(/待回座 1/).waitFor()
  await host.goto('about:blank')
  await host.goto(base)
  await host.waitForSelector('#resume')
  // Fill the remaining seats in the saved lobby without opening 39 more tabs.
  await host.evaluate(() => {
    const key = 'chosen-night-host-v1'
    const saved = JSON.parse(sessionStorage.getItem(key))
    for (let i = 1; i < 40; i++) {
      saved.players.push({ name: 'Test' + i, gender: 'm', online: false })
      saved.seats.push('seat-' + i)
    }
    sessionStorage.setItem(key, JSON.stringify(saved))
  })
  await host.click('#resume')
  await host.getByText(/待回座 40/).waitFor()
  assert.match(await host.innerText('#stage'), /Test39/)
  assert.equal(await host.locator('.absent bdi').count(), 40)
  const newcomer = await open(390)
  await newcomer.goto(invitation)
  await newcomer.fill('[name=nick]', 'New')
  await newcomer.selectOption('[name=gender]', 'f')
  await newcomer.click('form .cta')
  await newcomer.waitForSelector('#lobby, #again')
  assert.match(await newcomer.innerText('#app'), /房間已滿/)
  await first.goto(invitation)
  await first.click('form .cta')
  await first.waitForSelector('#lobby')
  assert.match(await host.innerText('.join'), /1 人已加入 .*待回座 39/)
})

test('同一瀏覽器的複製分頁不能接管仍在主持的房間', async (t) => {
  const { host } = await room(t)
  const sockets = socketCount()
  const popup = host.waitForEvent('popup')
  await host.evaluate(() => {
    window.open('about:blank')
  })
  const copy = await popup
  await simulateSignaling(copy)
  await copy.goto(base)
  if (await copy.locator('#resume').count()) await copy.click('#resume')
  await copy.getByText(/另一個分頁正在主持/).waitFor({ timeout: 3000 })
  assert.equal(socketCount(), sockets)
  assert(await host.isVisible('.join'))
  await host.close()
  await copy.reload()
  await copy.waitForSelector('#host')
  assert.equal(await copy.locator('#resume').count(), 0)
  assert.equal(await copy.evaluate(() => sessionStorage.getItem('chosen-night-host-v1')), null)
})

test('倒數期間無人送件，主持頁異常中斷仍能在接近中斷的時間暫停', async (t) => {
  const { host, play } = await room(t)
  await play()
  await host.waitForFunction(() => parseInt(document.querySelector('#stage time').textContent) <= 24)
  await host.evaluate(() => {
    window.skipSave = true
  })
  await host.reload()
  await host.waitForSelector('#stage[data-kind=side]')
  // The host offers Resume once somebody is back in their seat.
  await host.waitForFunction(() => document.querySelector('#pause')?.innerText === '繼續')
  const restored = await host.evaluate(
    () => JSON.parse(sessionStorage.getItem('chosen-night-host-v1')).game.left,
  )
  assert(restored <= 26500 && restored > 19000, 'restored milliseconds: ' + restored)
})

test('資料通道未報錯但停止回應，手機能主動回座且保留草選', async (t) => {
  const { host, play } = await room(t)
  const phone = await play()
  await phone.click('[data-i="0"]')
  const sockets = socketCount()
  await host.evaluate(() => {
    window.loseReplies = true
  })
  await host.click('#pause')
  await phone.getByText(/主持人暫停中/).waitFor({ timeout: 20000 })
  await host.click('#pause')
  await phone.waitForSelector('[data-i="0"][aria-pressed=true]')
  await phone.click('#submit')
  await phone.getByText(/已收到/).waitFor()
  await host.getByText('已收 1 / 2', { exact: true }).waitFor()
  assert.equal(socketCount(), sockets)
})

test('開啟備份後關閉主持分頁，從首頁重新接手原局，保留已收作答與原位', async (t) => {
  const { host, play, open } = await room(t)
  assert.equal(await host.evaluate(() => localStorage.length), 0)
  const code = await host.innerText('code')
  await fromMenu(host, '#backup')
  assert.match(await host.innerText('#backup'), /：開/)
  const phone = await play()
  await phone.click('[data-i="0"]')
  await phone.click('#submit')
  await phone.getByText(/已收到/).waitFor()
  await host.close()
  const restored = await open(1280)
  await restored.goto(base)
  assert((await restored.innerText('#resume')).includes(code))
  await restored.click('#resume')
  await restored.waitForSelector('#stage[data-kind=side]')
  // The host offers Resume once somebody is back in their seat.
  await restored.waitForFunction(() => document.querySelector('#pause')?.innerText === '繼續')
  await restored.getByText('在線 2 / 2', { exact: true }).waitFor()
  await restored.click('#pause')
  await restored.getByText('已收 1 / 2', { exact: true }).waitFor()
  await phone.getByText(/已收到/).waitFor()
})

test('關閉備份立即清除；空間不足時保留分頁復原並提醒主持人', async (t) => {
  const { host } = await room(t)
  await fromMenu(host, '#backup')
  await fromMenu(host, '#backup')
  assert.equal(await host.evaluate(() => localStorage.length), 0)
  await fromMenu(host, '#backup')
  await host.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (this === localStorage) throw new DOMException('Full', 'QuotaExceededError')
      return original.call(this, k, v)
    }
  })
  await host.locator('#file').setInputFiles({
    name: 'sample.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify([
        {
          question: ['本題', 'Question'],
          choices: [
            ['甲', 'A'],
            ['乙', 'B'],
          ],
          answer: 0,
          explanation: ['甲', 'A'],
          source: ['示例', 'Demo'],
        },
      ]),
    ),
  })
  await host.getByText(/本機備份失敗/).waitFor({ timeout: 4000 })
  assert.equal(await host.evaluate(() => localStorage.length), 0)
  await host.reload()
  await host.waitForSelector('code')
  assert.match(await host.innerText('#backup'), /：關/)
})

test('同一個 Chrome 設定檔整個關閉、重開，可復原房間且到期不再列出', async (t) => {
  const { mkdtemp, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const path = await mkdtemp(join(tmpdir(), 'night-smoke-'))
  let session
  t.after(async () => {
    await session?.close()
    await rm(path, { recursive: true, force: true })
  })
  async function restart(expire = false) {
    await session?.close()
    assert.equal(onlinePeers(), 0, 'closed browser must release its signaling ID')
    session = await chromium.launchPersistentContext(path, {
      channel: process.env.CHANNEL || 'chrome',
      viewport: { width: 1280, height: 720 },
    })
    const p = session.pages()[0]
    p.setDefaultTimeout(10000)
    await acceptPrompts(p)
    if (expire)
      await p.addInitScript(() => {
        const real = Date.now
        Date.now = () => real() + 4 * 60 * 60 * 1000
      })
    await simulateSignaling(p)
    await p.goto(base)
    return p
  }
  const host = await restart()
  await host.click('#host')
  const roomCode = await host.innerText('code')
  await fromMenu(host, '#backup')
  await host.waitForFunction(() =>
    Object.keys(localStorage).some((k) => k.startsWith('chosen-night-backup-')),
  )
  const back = await restart()
  await back.click('#resume')
  assert.equal(await back.innerText('code'), roomCode)
  const expired = await restart(true)
  await expired.waitForSelector('#host')
  assert.equal(await expired.locator('#resume').count(), 0)
  assert.equal(
    await expired.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('chosen-night-backup-'))),
    false,
  )
})

test('從背景返回會重抓自己的狀態，保留同題的草選，不重送作答', async (t) => {
  const { host, play } = await room(t)
  const phone = await play()
  await phone.click('[data-i="0"]')
  await phone.bringToFront()
  assert.equal(await phone.evaluate(() => document.hidden), false)
  // Miss one incoming pause, then one resume. Each wake event must recover
  // its own lost state before the 5 s idle probe can mask a broken listener.
  for (const event of ['visibilitychange', 'online']) {
    await host.evaluate(() => {
      window.dropped = false
      window.loseReplies = true
      document.querySelector('#pause').click()
    })
    await host.waitForFunction(() => window.dropped)
    await host.evaluate(() => {
      window.loseReplies = false
    })
    await phone.evaluate((type) => {
      const target = type === 'online' ? window : document
      target.dispatchEvent(new Event(type))
    }, event)
    if (event === 'visibilitychange') await phone.getByText(/主持人暫停中/).waitFor({ timeout: 3000 })
    else await phone.waitForSelector('form[data-kind=side]', { timeout: 3000 })
  }
  await phone.waitForSelector('[data-i="0"][aria-pressed=true]')
  await host.getByText('已收 0 / 2', { exact: true }).waitFor()
})

test('缺少跨分頁鎖時，仍可一般開房但拒絕持久備份', async (t) => {
  const { host } = await room(t)
  await host.evaluate(() => Object.defineProperty(navigator, 'locks', { value: undefined }))
  await fromMenu(host, '#backup')
  await host.getByText(/無法保護備份/).waitFor()
  assert.equal(await host.evaluate(() => localStorage.length), 0)
  assert.match(await host.innerText('#backup'), /：關/)
})

test('舊首頁接手時採用同一場最新的本機備份', async (t) => {
  const { host, join } = await room(t)
  await join('One')
  await host.goto('about:blank')
  await host.goto(base)
  await host.waitForSelector('#resume')
  const popup = host.waitForEvent('popup')
  await host.evaluate(() => {
    window.open('about:blank')
  })
  const copy = await popup
  await simulateSignaling(copy)
  await copy.goto(base)
  await copy.waitForSelector('#resume')
  await host.click('#resume')
  await fromMenu(host, '#backup')
  await join('Two')
  await host.getByText(/2 人已加入|1 人已加入 .*待回座 1/).waitFor()
  await host.close()
  await copy.click('#resume')
  await copy.waitForSelector('code', { timeout: 6000 })
  assert.match(await copy.innerText('.join'), /待回座 2|2 人已加入|1 人已加入 .*待回座 1/)
  assert.match(await copy.innerText('#backup'), /：開/)
})

test('切換到另一房時取消，原分頁的房間仍可回復', async (t) => {
  const { host, open } = await room(t)
  const code = await host.innerText('code')
  const other = await open(1280)
  await other.goto(base)
  await other.click('#host')
  await fromMenu(other, '#backup')
  await other.close()
  await host.goto('about:blank')
  await host.goto(base)
  await host.selectOption('#restoreRoom', '1')
  host.removeAllListeners('dialog')
  host.on('dialog', (d) => d.dismiss())
  await host.click('#resume')
  await host.selectOption('#restoreRoom', '0')
  await host.click('#resume')
  assert.equal(await host.innerText('code'), code)
})

test('主持人重整時房間暫離，下一次配對無回應，手機仍能快速回座並保留草選', async (t) => {
  const offers = []
  let start, phone
  const { host, play } = await room(t, (p) => {
    if (!start || p !== phone) return
    offers.push(Date.now() - start)
    if (offers.length === 1) return 'expire'
    if (offers.length === 2) return 'drop'
  })
  phone = await play()
  await phone.click('[data-i="0"]')
  const before = socketCount()
  start = Date.now()
  await host.reload()
  await host.getByText('在線 2 / 2', { exact: true }).waitFor({ timeout: 85000 })
  await phone.getByText(/主持人暫停中/).waitFor()
  const elapsed = Date.now() - start
  t.diagnostic(JSON.stringify({ offers, elapsed, newSockets: socketCount() - before }))
  await host.click('#pause')
  await phone.waitForSelector('[data-i="0"][aria-pressed=true]')
  await phone.click('#submit')
  await host.getByText('已收 1 / 2', { exact: true }).waitFor()
  assert.equal(offers.length, 3)
  assert(elapsed < 10000, 'slow recovery: ' + elapsed)
  assert.equal(socketCount() - before, 1, 'only the host should reopen signaling')
})

test('連續兩次配對無回應才換手機連線，首次換線不套用第三次退避', async (t) => {
  let phone, start
  const offers = []
  const { host, play } = await room(t, (p) => {
    if (!start || p !== phone) return
    offers.push(Date.now() - start)
    if (offers.length <= 2) return 'drop'
  })
  phone = await play()
  await phone.click('[data-i="0"]')
  await phone.click('#submit')
  await phone.getByText(/已收到/).waitFor()
  const before = socketCount()
  start = Date.now()
  await host.reload()
  await host.getByText('在線 2 / 2', { exact: true }).waitFor({ timeout: 26000 })
  await phone.getByText(/主持人暫停中/).waitFor()
  const elapsed = Date.now() - start
  t.diagnostic(JSON.stringify({ offers, elapsed, newSockets: socketCount() - before }))
  assert.equal(offers.length, 3)
  assert.equal(socketCount() - before, 2, 'the host and only the stalled phone reopen signaling')
  await host.click('#pause')
  await phone.getByText(/已收到/).waitFor()
  await host.getByText('已收 1 / 2', { exact: true }).waitFor()
})

test('確認視窗久開不讓手機斷線，換關後自動關閉且不誤收下一題', async (t) => {
  const { host, play } = await room(t)
  const phone = await play()
  host.removeAllListeners('dialog')
  let native
  host.once('dialog', (d) => { native = d })
  await host.evaluate(() => {
    window.holdAsk = true
  })
  await phone.evaluate(() => {
    const warn = document.querySelector('#warn')
    new MutationObserver(() => {
      if (!warn.hidden) window.warned = warn.textContent
    }).observe(warn, { attributes: true, childList: true })
  })
  const opening = host.click('#close', { timeout: 20000 })
  await phone.waitForTimeout(12000)
  if (native) await native.dismiss()
  await opening
  assert.equal(await phone.evaluate(() => window.warned), undefined)
  assert(await host.isVisible('dialog.ask'))
  await phone.click('[data-i="0"]')
  await phone.click('#submit')
  await phone.getByText(/已收到/).waitFor()
  await host.getByText('已收 1 / 2', { exact: true }).waitFor()
  assert(await host.isVisible('dialog.ask'))
  await host.keyboard.press('p')
  assert.equal(await host.innerText('#pause'), '暫停')
  await host.waitForSelector('#stage[data-phase=sealed], #stage[data-phase=result]', { timeout: 30000 })
  assert.equal(await host.locator('dialog.ask').count(), 0)
  await host.waitForSelector('#next, #reveal')
})

test('確認視窗可取消；開始前又有人離線時重新詢問，不足兩人不開局', async (t) => {
  const { host, join } = await room(t)
  const phones = [await join('One'), await join('Two'), await join('Three'), await join('Four')]
  // Closing a page can take the host half a minute to notice. Hang up first.
  async function leave(phone) {
    await phone.evaluate(() => window.links.forEach((link) => link.close()))
    await phone.close()
  }
  await host.evaluate(() => {
    window.holdAsk = true
  })
  await leave(phones[2])
  await host.getByText(/待回座 1/).waitFor()
  assert.match(await host.innerText('#stage'), /Three/)
  await host.click('#start')
  assert.match(await host.innerText('dialog.ask'), /Three[\s\S]*3 人.*1 隊/)
  const newPlayer = await join('Five')
  await host.getByText(/4 人已加入/).waitFor()
  await host.click('#askYes')
  assert.match(await host.innerText('dialog.ask'), /Three[\s\S]*4 人.*1 隊/)
  await host.keyboard.press('Escape')
  await host.waitForSelector('dialog.ask', { state: 'detached' })
  await leave(newPlayer)
  await host.getByText(/待回座 2/).waitFor()
  await host.click('#start')
  await host.click('#askNo')
  assert.equal(await host.locator('dialog.ask').count(), 0)
  assert(await host.isVisible('.join'))
  await host.click('#start')
  await leave(phones[3])
  await host.getByText(/待回座 3/).waitFor()
  await host.click('#askYes')
  assert(await host.isVisible('dialog.ask'))
  assert.match(await host.innerText('dialog.ask'), /Three[\s\S]*Four[\s\S]*2 人.*1 隊/)
  assert.equal(await host.locator('#stage[data-kind]').count(), 0)
  await leave(phones[1])
  await host.getByText(/待回座 4/).waitFor()
  await host.click('#askYes')
  assert.equal(await host.locator('dialog.ask').count(), 0)
  assert(await host.isVisible('.join'))
  assert.equal(await host.locator('#stage[data-kind]').count(), 0)
})

test('確認視窗忽略長按 Enter 和空白鍵，放開再按才收題', async (t) => {
  const { host, play } = await room(t)
  await play()
  await host.evaluate(() => {
    window.holdAsk = true
  })
  await host.focus('#close')
  await host.keyboard.down('Enter')
  await host.waitForSelector('dialog.ask[open]')
  await host.keyboard.down('Enter')
  await host.keyboard.up('Enter')
  assert.equal(await host.getAttribute('#stage', 'data-phase'), 'play')
  assert(await host.isVisible('dialog.ask[open]'))
  await host.keyboard.press('Escape')
  await host.waitForSelector('dialog.ask', { state: 'detached' })
  await host.evaluate(() => document.activeElement.blur())
  await host.keyboard.down('Space')
  await host.waitForSelector('dialog.ask[open]')
  await host.keyboard.down('Space')
  await host.keyboard.up('Space')
  assert.equal(await host.getAttribute('#stage', 'data-phase'), 'play')
  assert(await host.isVisible('dialog.ask[open]'))
  await host.keyboard.press('Enter')
  await host.waitForSelector('#stage[data-phase=sealed]')
  assert.equal(await host.locator('dialog.ask').count(), 0)
})

test('選秀前列出待回座暱稱，排除前顯示實際人數與隊數，取消後仍可回座', async (t) => {
  const { host, join } = await room(t)
  await host.setViewportSize({ width: 1024, height: 768 })
  const waiting = await join('<Lee>')
  await Promise.all(Array.from({ length: 7 }, (_, i) => join('Test' + i)))
  await host.getByText(/8 人已加入/).waitFor()
  await host.click('#start')
  for (let i = 0; i < 260; i++) {
    if ((await host.getAttribute('#stage', 'data-kind')) === 'rank') break
    await host.locator('#open, #close, #reveal, #next').click()
  }
  assert.equal(await host.inputValue('#size'), '2')
  await host.evaluate(() => { window.holdAsk = true })
  const url = waiting.url()
  await waiting.evaluate(() => window.links.forEach((link) => link.close()))
  await waiting.goto('about:blank')
  await host.waitForSelector('#drop')
  assert.match(await host.locator('.places div:has(.offline)').innerText(), /<Lee>/)
  await host.check('#drop')
  assert.equal(await host.inputValue('#size'), '1')
  await host.click('#next')
  assert.match(await host.innerText('dialog.ask'), /<Lee>[\s\S]*7 人.*1 隊.*不進行選秀/)
  assert(await host.locator('#askNo:focus').count())
  await host.keyboard.press('Enter')
  await host.waitForSelector('dialog.ask', { state: 'detached' })
  // Even the same offline name can represent a different draft after two changes.
  await host.click('#next')
  await waiting.goto(url)
  await waiting.click('form .cta')
  await host.waitForSelector('#drop', { state: 'detached' })
  await waiting.evaluate(() => window.links.forEach((link) => link.close()))
  await waiting.goto('about:blank')
  await host.waitForSelector('#drop')
  await host.click('#askYes')
  assert.equal(await host.getAttribute('#stage', 'data-kind'), 'rank')
  assert.equal(await host.isChecked('#drop'), false)
  await waiting.goto(url)
  await waiting.click('form .cta')
  await host.getByText('在線 8 / 8', { exact: true }).waitFor()
  assert.equal(await host.locator('#drop, .offline').count(), 0)
  assert.equal(await host.inputValue('#size'), '2')
  await host.click('#next')
  await host.waitForSelector('#stage[data-kind=draft][data-brief=true]')
  assert.equal(await host.innerText('#open'), '開始選秀 →')
  assert.equal(await host.innerText('#stage time'), '')
  assert.match(await host.innerText('#stage'), /隊長輪流在手機選人.*每次八秒/s)
  await host.click('#open')
  const seq = await host.getAttribute('#stage', 'data-seq')
  assert.match(await host.innerText('#close'), /替 A 隊隨機選人/)
  await host.click('#close')
  assert.match(await host.innerText('dialog.ask'), /替 A 隊隨機選一位符合名額的隊員/)
  await host.click('#askNo')
  assert.equal(await host.getAttribute('#stage', 'data-seq'), seq)
  await host.click('#close')
  await host.click('#askYes')
  await host.waitForSelector('#stage[data-seq="' + (Number(seq) + 1) + '"]')
  assert.match(await host.innerText('#close'), /替 B 隊隨機選人/)
  assert.equal(await host.locator('.roster bdi').count(), 3)
})

test('排除離線確認中仍可入房，第八位到場時舊確認失效、改為兩隊並鎖定選秀', async (t) => {
  const { host, join } = await room(t)
  const [first] = await Promise.all(Array.from({ length: 8 }, (_, i) => join('Guest' + i)))
  await host.getByText(/8 人已加入/).waitFor()
  await host.click('#start')
  for (let i = 0; i < 260 && !(await host.isVisible('#stage[data-kind=rank]')); i++)
    await host.locator('#open, #close, #reveal, #next').click()
  await host.evaluate(() => { window.holdAsk = true })
  await first.evaluate(() => window.links.forEach((c) => c.close()))
  await first.goto('about:blank')
  await host.check('#drop')
  await host.click('#next')
  assert.match(await host.innerText('dialog.ask'), /7 人.*1 隊/)
  const late = await join('Late', 'form[data-kind=rank]')
  await host.click('#askYes')
  assert.equal(await host.getAttribute('#stage', 'data-kind'), 'rank')
  assert.equal(await host.inputValue('#size'), '2')
  await host.click('#next')
  assert.match(await host.innerText('dialog.ask'), /8 人.*2 隊/)
  await host.click('#askYes')
  await late.waitForSelector('form[data-kind=draft]')
  assert.equal(await host.locator('#join-code').count(), 0)
  const guest = await join('After', '#again')
  assert.match(await guest.innerText('#app'), /已確認分隊/)
})

test('主持人 WebSocket 斷線自動暫停，全員回座後主持繼續，同題保留草選', async (t) => {
  const { host, play } = await room(t)
  const phone = await play()
  await phone.click('[data-i="0"]')
  await host.evaluate(() => window.links.at(-1).close())
  await host.waitForFunction(() => document.querySelector('#pause')?.textContent === '繼續')
  await host.getByText('在線 2 / 2', { exact: true }).waitFor()
  await phone.getByText('主持人暫停中').waitFor()
  await host.click('#pause')
  await phone.waitForSelector('[data-i="0"][aria-pressed=true]')
  await phone.click('#submit')
  await host.getByText('已收 1 / 2', { exact: true }).waitFor()
})

test('開題收起手機玩法，重開可看秒數，排名說明接到下一關', async (t) => {
  const { host, join } = await room(t)
  const [player] = await Promise.all([join('Ada'), join('Ben')])
  await host.click('#start')
  const next = () => host.locator('#open, #close, #reveal, #next').click()
  for (let i = 0; i < 60 && !(await host.isVisible('#stage[data-kind=cube][data-brief=true]')); i++) await next()
  await player.waitForSelector('form[data-kind=cube][data-brief=true]')
  await player.click('#rules')
  await player.waitForSelector('dialog.rules[open]')
  while (await host.isVisible('#stage[data-brief=true]')) await host.click('#open')
  await player.waitForSelector('form[data-kind=cube][data-brief=false]')
  assert.equal(await player.locator('dialog.rules[open]').count(), 0)
  await player.fill('#value', '12')
  await player.click('#rules')
  await player.waitForFunction(() => /\d/.test(document.querySelector('dialog.rules time')?.textContent))
  await player.click('#exitRules')
  assert.equal(await player.inputValue('#value'), '12')
  // Skip the halfway standings. The one between chapters names the next chapter.
  for (let i = 0; i < 60 && !/下一關/.test(await host.evaluate(() => document.querySelector('#stage[data-kind=board] header')?.innerText ?? '')); i++) await next()
  await player.waitForSelector('form[data-kind=rank]')
  await player.click('#rules')
  assert.match(await player.innerText('#ruleTitle'), /目前個人排名/)
  assert.match(await player.innerText('dialog.rules'), /下一關.*聖經二選一/)
  await fromMenu(host, '#rules')
  assert.match(await host.innerText('#ruleTitle'), /目前個人排名/)
})
