// BASE_URL=http://127.0.0.1:4173/ node --test tests/show.mjs
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { chromium } from 'playwright'
import { acceptPrompts, simulateSignaling, fromMenu, openAt } from './signaling.mjs'
import { scenes } from '../src/story.js'

const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4196/')
assert(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), '片頭測試只允許本機網址')
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
after(() => browser.close())
const playing = '#stage[data-kind=intro][data-phase=play]'
const result = '#stage[data-kind=intro][data-phase=result]'

function observePlayback(failAudio) {
  const probe = (window.audioProbe = { attempts: 0, unlocked: false, starts: 0, peaks: 0 })
  const meters = new Map()
  const connect = AudioNode.prototype.connect
  window.AudioContext = window.webkitAudioContext = class extends AudioContext {
    constructor(...args) {
      probe.attempts++
      if (failAudio) throw new DOMException('Audio unavailable', 'NotSupportedError')
      super(...args)
      const update = () => {
        if (this.state === 'running') probe.unlocked = true
      }
      this.addEventListener('statechange', update)
      update()
      const meter = this.createAnalyser()
      meter.fftSize = 1024
      meters.set(this.destination, meter)
    }
  }
  // Tap the final mix, after gain/mute controls. Leave the native output connected.
  AudioNode.prototype.connect = function (target, ...args) {
    const output = connect.call(this, target, ...args)
    if (meters.has(target)) connect.call(this, meters.get(target), args[0] ?? 0)
    return output
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    start.apply(this, args)
    if (this.buffer) probe.starts++
  }
  const samples = new Float32Array(1024)
  setInterval(() => {
    for (const meter of meters.values()) {
      if (meter.context.state !== 'running') continue
      meter.getFloatTimeDomainData(samples)
      if (samples.some((v) => Math.abs(v) > 0.0001)) probe.peaks++
    }
  }, 40)
}

async function show(t, failAudio = false, missingTrack = false) {
  const pages = [],
    errors = []
  t.after(async () => {
    await Promise.all(pages.map((p) => p.close()))
    assert.deepEqual(errors, [])
  })
  async function open(url, width, fail = false) {
    const page = await browser.newPage({ viewport: { width, height: 780 }, serviceWorkers: 'block' })
    pages.push(page)
    page.setDefaultTimeout(12000)
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route(
      (url) => url.origin !== base.origin,
      (route) => route.abort(),
    )
    await page.routeWebSocket(
      (url) => !url.pathname.startsWith('/v1/'),
      (ws) => ws.close(),
    )
    await simulateSignaling(page)
    await acceptPrompts(page)
    await page.addInitScript(observePlayback, fail)
    await page.goto(url)
    return page
  }
  const host = await open(base.href, 1366, failAudio)
  if (missingTrack) await host.route('**/audio/podium.mp3', (route) => route.fulfill({ status: 404 }))
  await host.click('#host')
  const invite = await host.getAttribute('.join a', 'href')
  async function join(en) {
    const phone = await open(invite, 390)
    if (en) await phone.click('#language')
    await phone.fill('[name=nick]', en ? 'Two' : 'One')
    await phone.selectOption('[name=gender]', en ? 'f' : 'm')
    await phone.click('form .cta')
    await phone.waitForSelector('#lobby')
    return phone
  }
  const phones = await Promise.all([join(false), join(true)])
  if (!failAudio) await host.waitForFunction(() => window.audioProbe.unlocked)
  const started = performance.now()
  await host.click('#start')
  await host.waitForSelector(playing + ' #cinema canvas')
  await host.waitForSelector(playing + ' #story')
  await phones[0]
    .locator('form[data-kind=intro]')
    .getByText('先看大螢幕，現在不用作答。', { exact: true })
    .waitFor()
  await phones[1]
    .locator('form[data-kind=intro]')
    .getByText(/watch the (big )?screen/i)
    .waitFor()
  for (const phone of phones) assert.equal(await phone.locator('#sound, #cinema').count(), 0)
  return { host, phones, started }
}

async function frame(host) {
  return host.locator('#cinema canvas').evaluate((canvas) => {
    const sample = document.createElement('canvas')
    sample.width = 64
    sample.height = 36
    sample.getContext('2d').drawImage(canvas, 0, 0, sample.width, sample.height)
    return sample.toDataURL()
  })
}

async function audible(host) {
  const before = await host.evaluate(() => window.audioProbe.peaks)
  await host.waitForFunction((n) => window.audioProbe.starts > 0 && window.audioProbe.peaks >= n + 3, before)
}

async function quiet(host, paused) {
  await host.waitForTimeout(300) // Allow a short fade and the analyser's previous buffer to clear.
  const peaks = await host.evaluate(() => window.audioProbe.peaks)
  const still = await frame(host)
  const caption = await host.innerText('#story')
  await host.waitForTimeout(1100)
  assert.equal(await host.evaluate(() => window.audioProbe.peaks), peaks, '靜音或暫停時仍有輸出')
  assert.equal((await frame(host)) === still, paused, '只有暫停時畫面應停止')
  if (paused) assert.equal(await host.innerText('#story'), caption)
}

async function skip(host) {
  await host.evaluate(() => {
    window.holdAsk = true
  })
  await host.click('#close')
  await host.waitForSelector('dialog.ask[open] #askYes')
  assert(await host.isVisible(playing))
  await host.click('#askYes')
  await host.waitForSelector(result)
  await host.evaluate(() => {
    window.holdAsk = false
  })
}

async function side({ host, phones }) {
  await openAt(host, 'side')
  for (const phone of phones) {
    await phone.waitForSelector('form[data-kind=side] #submit')
    assert.equal(await phone.evaluate(() => window.audioProbe.starts), 0)
    assert.equal(await phone.evaluate(() => window.audioProbe.peaks), 0)
  }
}

test('片頭暫停、繼續、靜音重播與重整回座，主持可略過並讓雙語手機開始選邊站', async (t) => {
  const room = await show(t)
  const { host, phones } = room
  assert.equal(await host.getAttribute('#sound', 'aria-pressed'), 'true')
  await audible(host)
  await host.click('#pause')
  await phones[0].getByText('主持人暫停中').waitFor()
  await quiet(host, true)
  await host.click('#pause')
  await audible(host)
  await fromMenu(host, '#sound')
  assert.equal(await host.getAttribute('#sound', 'aria-pressed'), 'false')
  await quiet(host, false)
  const muted = await host.evaluate(() => window.audioProbe.peaks)
  await skip(host)
  await fromMenu(host, '#replay')
  await host.waitForSelector(playing)
  assert.equal(await host.getAttribute('#sound', 'aria-pressed'), 'false')
  await quiet(host, false)
  assert.equal(await host.evaluate(() => window.audioProbe.peaks), muted, '略過和重播時不得短暫出聲')
  await fromMenu(host, '#sound')
  assert.equal(await host.getAttribute('#sound', 'aria-pressed'), 'true')
  await audible(host)
  await fromMenu(host, '#sound')
  await host.reload()
  await host.waitForSelector(playing)
  assert.equal(await host.innerText('#pause'), '繼續')
  assert.equal(await host.getAttribute('#sound', 'aria-pressed'), 'false')
  await phones[0].getByText('主持人暫停中').waitFor()
  await phones[1].getByText('Paused by host').waitFor()
  await host.getByText('在線 2 / 2', { exact: true }).waitFor()
  await quiet(host, true)
  await host.click('#pause')
  await quiet(host, false)
  await skip(host)
  await side(room)
})

test('投影中文字幕與英文手機字幕隨片頭更新，完整播放 25 秒後等待主持人操作', async (t) => {
  const { host, started, phones } = await show(t)
  const first = await frame(host)
  for (const [at, zh, en] of scenes.intro.lines) {
    await host.waitForFunction(
      ([zh, en]) => {
        const text = document.querySelector('#story')?.innerText ?? ''
        return text.includes(zh) && !text.includes(en)
      },
      [zh, en],
    )
    if (at === 0) await audible(host)
    // The projector is Chinese only. A phone set to English carries the translation.
    await phones[1].waitForFunction((en) => document.querySelector('#caption')?.textContent === en, en)
    assert.equal(await phones[0].locator('#caption').count(), 0)
  }
  assert((await frame(host)) !== first, '片頭動畫未更新')
  await host.waitForSelector(result)
  const elapsed = performance.now() - started
  t.diagnostic('片頭播放至結算 ' + Math.round(elapsed) + ' ms')
  assert(elapsed >= 24800 && elapsed < 30000)
  await host.waitForTimeout(1200)
  assert(await host.isVisible(result))
  assert.equal(await host.locator('#menu #replay').count(), 1)
  await side({ host, phones })
})

test('音訊裝置無法初始化，無聲片頭仍能播放、略過並進入選邊站', async (t) => {
  const room = await show(t, true)
  assert(await room.host.evaluate(() => window.audioProbe.attempts > 0), '未觸發音訊失敗路徑')
  await quiet(room.host, false)
  await skip(room.host)
  await side(room)
})

test('單一過場檔失效時，其餘聲音仍可開關且不誤報靜音', async (t) => {
  const { host } = await show(t, false, true)
  await audible(host)
  assert.match(await host.innerText('#sound'), /⚠/)
  assert.notEqual(await host.getAttribute('#options', 'data-alert'), null)
  assert.equal(await host.getAttribute('#sound', 'aria-pressed'), 'true')
  await fromMenu(host, '#sound')
  assert.equal(await host.getAttribute('#sound', 'aria-pressed'), 'false')
  await quiet(host, false)
  await fromMenu(host, '#sound')
  await audible(host)
})

test('全員斷線時停止作答倒數，回座後由主持人繼續', async (t) => {
  const room = await show(t)
  const { host, phones } = room
  await skip(host)
  await host.click('#next')
  const invite = phones[0].url()
  await Promise.all(phones.map((phone) => phone.goto('about:blank')))
  await host.waitForSelector('#open:disabled')
  assert.match(await host.innerText('footer'), /等待回座/)
  async function returnToSeat() {
    await phones[0].goto(invite)
    await phones[0].click('form .cta')
    await host.getByText('在線 1 / 2', { exact: true }).waitFor()
  }
  await returnToSeat()
  await host.click('#open')
  await phones[0].waitForSelector('#submit')
  await phones[0].goto('about:blank')
  await host.getByText('在線 0 / 2', { exact: true }).waitFor()
  assert.equal(await host.isDisabled('#pause'), true)
  assert.match(await host.innerText('footer'), /等待回座/)
  await returnToSeat()
  await host.waitForSelector('#pause:enabled')
  await host.click('#pause')
  await phones[0].waitForSelector('#submit')
})

test('答案音效與說明播完才接受下一題，空白鍵也遵守', async (t) => {
  const room = await show(t)
  const { host } = room
  await skip(host)
  await side(room)
  await host.click('#close')
  await host.click('#reveal')
  const seq = await host.getAttribute('#stage', 'data-seq')
  assert(await host.isDisabled('#next'))
  const progress = () => host.locator('#next').evaluate(el =>
    new DOMMatrix(getComputedStyle(el, '::after').transform).a)
  assert.equal(await host.getAttribute('#next', 'aria-label'), '揭曉中')
  const start = await progress()
  await host.keyboard.press('Space')
  await host.waitForTimeout(2000)
  const later = await progress()
  assert(start < later && later < 1, '揭曉進度須隨時間增加')
  assert.equal(await host.getAttribute('#stage', 'data-seq'), seq)
  assert(await host.isDisabled('#next'))
  await host.click('#next')
  assert.notEqual(await host.getAttribute('#stage', 'data-seq'), seq)
})
