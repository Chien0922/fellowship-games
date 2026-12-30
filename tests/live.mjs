import { lengths } from '../src/story.js'
import { sizes } from '../src/draft.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { simulateSignaling, acceptPrompts, onlinePeers, socketCount, fromMenu } from './signaling.mjs'
const n = Number(process.argv[2] || 2)
const teamCount = sizes(n)[0]
const sceneOrder = ['intro', 'solo', 'draft', 'team', 'final', 'podium']
const base = process.argv[3] || 'http://127.0.0.1:4196/'
const heavy = process.argv[4] === 'heavy'
const localSignal = process.argv.includes('--local-signal')
const playScenes = process.argv.includes('--play-scenes')
const backup = process.argv.includes('--backup')
const recover = process.argv.includes('--recover')
const out =
  'output/live-' + n + (heavy ? '-heavy' : '') + (localSignal ? '-local' : '') + (recover ? '-recover' : '') +
  (backup ? '-backup' : '') + (playScenes ? '-show' : '')
await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
})
const report = {
  n,
  heavy,
  localSignal,
  base,
  errors: [],
  rounds: [],
  scenes: [],
  cards: [],
  cardBreaks: 0,
  joins: 0,
  idRequests: 0,
  recover,
  connections: 0,
  submissions: 0,
  started: Date.now(),
}
const timeout = setTimeout(() => browser.close(), 360000)
async function open(url, i) {
  const p = await browser.newPage({
    viewport: i ? { width: 375, height: 740 } : { width: 1366, height: 768 },
    reducedMotion: playScenes ? 'no-preference' : 'reduce',
  })
  p.setDefaultTimeout(27000)
  await acceptPrompts(p)
  p.on('pageerror', (e) => {
    report.errors.push([i, e.message])
    console.error('error', i, e.message.slice(0, 180))
  })
  p.on('crash', () => report.errors.push(['crash', i]))
  p.on('request', (req) => {
    if (new URL(req.url()).pathname === '/peerjs/id') report.idRequests++
  })
  p.on('requestfailed', (req) => console.error(i, req.url().split('?')[0], req.failure()))
  if (localSignal) await simulateSignaling(p, recover && i % 5 === 0 ? 1 : 0)
  p.on('websocket', (ws) => {
    if (!new URL(ws.url()).pathname.startsWith('/v1/')) return
    report.connections++
    ws.on('socketerror', () => {
      report.socketErrors = (report.socketErrors ?? 0) + 1
    })
  })
  if (playScenes) {
    await p.addInitScript(() => {
      window.playback = []
      window.transfers = []
      window.handoffs = 0
      window.spent = 0
      addEventListener('animationstart', e => {
        if (e.animationName === 'use-card') window.spent++
      })
      const animate = Element.prototype.animate
      Element.prototype.animate = function (...args) {
        const animation = animate.apply(this, args)
        if (this.matches('.handoff')) window.handoffs++
        if (this.matches('.roster [data-seat]')) window.transfers.push(this.dataset.seat)
        return animation
      }
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.playback.push(this.buffer.duration)
        return start.apply(this, args)
      }
    })
  }
  await p.goto(url)
  return p
}
const p = await open(base, 0)
const players = []
const click = async (p, selector) => p.evaluate((s) => document.querySelector(s).click(), selector)
const save = async () => writeFile(out + '/result.json', JSON.stringify(report, null, 2))
async function join(pl, i, reload = false) {
  if (reload) await pl.reload()
  else {
    if (i % 2 === 1) await pl.click('#language')
    await pl.fill('[name=nick]', 'Demo' + i)
    await pl.selectOption('[name=gender]', i % 3 === 1 ? 'f' : 'm')
  }
  await pl.click('form .cta')
  const target = reload ? 'form[data-kind]' : '#lobby'
  await pl.waitForSelector(target + ',#again', { timeout: 97000 })
  if (await pl.locator('#again').count()) {
    const reason = await pl.locator('h2').innerText()
    if (recover) throw Error('manual retry needed')
    if (!/逾時|Timeout|連線|Connection/.test(reason)) throw Error(reason)
    report.retries = (report.retries || 0) + 1
    console.log('retry', i, reason)
    await pl.click('#again')
    await pl.fill('[name=nick]', 'Demo' + i)
    await pl.selectOption('[name=gender]', i % 3 === 1 ? 'f' : 'm')
    await pl.click('form .cta')
  }
  await pl.waitForSelector(target)
  if (!reload) {
    if (i < 2) await pl.screenshot({ path: out + '/waiting-' + i + '.png' })
    assert.equal(await pl.locator('#player .poster h1').textContent(), '天選之夜')
    assert.equal(await pl.locator('#player .wordmark').textContent(), '')
  }
}
try {
  await p.screenshot({ path: out + '/home.png' })
  await p.click('#host')
  await p.waitForSelector('code,#again', { timeout: 97000 })
  if (await p.locator('#again').count()) {
    if (recover) throw Error('manual host retry needed')
    report.hostRetry = true
    await p.click('#again')
    await p.click('#host')
  }
  await p.waitForSelector('code')
  if (backup) {
    await fromMenu(p, '#backup')
    assert.match(await p.innerText('#backup'), /：開/)
  }
  const href = await p.locator('a').first().getAttribute('href')
  console.log('opened', n)
  for (let i = 0; i < n; i++) {
    const pl = await open(i ? href : base, i + 1)
    players.push(pl)
    await pl.waitForSelector('[name=nick]')
    if (!i) await pl.screenshot({ path: out + '/join.png' })
    if (!i) await pl.fill('[name=room]', await p.locator('code').innerText())
  }
  const batch = recover ? n : 5
  const began = Date.now()
  for (let i = 0; i < n; i += batch)
    await Promise.all(
      players.slice(i, i + batch).map(async (pl, j) => {
        try {
          await join(pl, i + j)
          report.joins++
          if (report.joins % 5 === 0) console.log('seats', report.joins)
        } catch (e) {
          console.log('failed to join', i + j)
          throw e
        }
      }),
    )
  report.joinMs = Date.now() - began
  const countSockets = () => (localSignal ? socketCount() : report.connections)
  report.joinConnections = countSockets()
  if (recover && localSignal) assert.equal(report.joinConnections, n + 2 + Math.floor(n / 5))
  console.log('joined', report.joins, report.joinMs, report.joinConnections)
  async function reloadHost(h) {
    const at = Date.now(),
      before = countSockets()
    await p.reload()
    await p.waitForSelector('#stage[data-kind="' + h.kind + '"][data-seq="' + h.seq + '"]', {
      timeout: 97000,
    })
    report[h.kind + 'HostReadyMs'] = Date.now() - at
    await p.getByText('在線 ' + n + ' / ' + n, { exact: true }).waitFor({ timeout: 190000 })
    assert.equal(await p.locator('#pause').innerText(), '繼續')
    await Promise.all(players.map((pl) => pl.getByText(/主持人暫停中|Paused by host/).waitFor()))
    assert.equal(await p.isVisible('#warn'), false)
    report[h.kind + 'RestoreMs'] = Date.now() - at
    report[h.kind + 'NewSockets'] = countSockets() - before
    if (localSignal) assert.equal(report[h.kind + 'NewSockets'], 1)
    console.log('restored', h.kind, report[h.kind + 'RestoreMs'], 'host ready', report[h.kind + 'HostReadyMs'], 'new sockets', countSockets() - before)
    await click(p, '#pause')
  }
  await p.screenshot({ path: out + '/lobby.png' })
  await click(p, '#start')
  const seen = new Set()
  for (let step = 0; step < 170 + n; step++) {
    const h = await p.evaluate(() => ({
      kind: document.querySelector('#stage')?.dataset.kind,
      scene: document.querySelector('#stage')?.dataset.scene,
      phase: document.querySelector('#stage')?.dataset.phase,
      seq: document.querySelector('#stage')?.dataset.seq,
    }))
    if (!h.kind) throw Error('no round')
    if (h.phase === 'end') break
    report.rounds.push(h)
    const showing = h.phase === 'play' && (h.kind === 'intro' || h.kind === 'scene')
    if (showing) {
      assert.equal(h.scene, sceneOrder[report.scenes.length])
      assert.equal(h.kind, h.scene === 'intro' ? 'intro' : 'scene')
      report.scenes.push(h.scene)
    }
    if (showing || !seen.has(h.kind)) {
      const shot = showing && h.kind === 'scene' ? 'scene-' + h.scene : h.kind
      console.log(step, shot)
      seen.add(h.kind)
      await p.screenshot({ path: out + '/' + shot + '.png' })
    }
    if (h.phase === 'result') {
      if (h.kind === 'reveal' && playScenes) {
        await players[0].waitForSelector('.settlement')
        await players[0].waitForTimeout(1450)
        await players[0].screenshot({ path: out + '/pact-result.png' })
      }
      if (h.kind === 'offer') {
        await p.getByText(/選卡完成/).waitFor()
        if (++report.cardBreaks === 1) assert.equal(await p.locator('#trim').count(), 1)
      }
      if (recover && localSignal && n === 2 && h.kind === 'scene' && h.scene === 'solo') {
        await fromMenu(p, '#trim')
        assert.equal(await p.locator('#trim').count(), 0)
        report.trimmed = true
      }
      if (h.kind === 'side' && !report.side) {
        await players[0].waitForSelector('form[data-phase=result][data-kind=side] a')
        await players[0].screenshot({ path: out + '/answer.png' })
        await p.screenshot({ path: out + '/answer-host.png' })
        report.side = true
      }
      for (const pl of players)
        if (await pl.locator('[data-use=double]').count()) {
          await p.getByText(/隊可宣告加倍/).waitFor()
          await click(pl, '[data-use=double]')
          await pl.getByText(/已宣告|Declared/).waitFor()
          await p.getByText(/隊加倍！/).waitFor()
          if (!report.cards.includes('double')) await p.screenshot({ path: out + '/double.png' })
          report.cards.push('double')
        }
      await p.click('#next')
      continue
    }
    if (h.phase === 'sealed') {
      await click(p, '#reveal')
      continue
    }
    if (h.phase === 'retry') throw Error('incomplete leg')
    await Promise.all(
      players.map((pl) =>
        pl.waitForFunction((seq) => document.querySelector('form')?.dataset.seq === seq, h.seq, {
          timeout: 12000,
        }),
      ),
    )
    if (await p.locator('#open').count()) {
      // The host explains first. No phone can choose until the choices open.
      report.briefs = [...(report.briefs ?? []), h.kind]
      await Promise.all(players.map((pl) => pl.getByText(/先看大螢幕聽說明|Listen first/).waitFor()))
      for (const pl of players) assert.equal(await pl.locator('#submit').count(), 0)
      await click(p, '#open')
      await Promise.all(players.map((pl) => pl.waitForSelector('form[data-brief=false]')))
    }
    if (showing) {
      await Promise.all(
        players.map(async (pl) => {
          assert.equal(await pl.locator('#submit').count(), 0, h.scene)
        }),
      )
      h.sent = 0
      // Reload while the medals are on screen. The stored draw and final scores
      // must survive both the restore and the transition to the score breakdown.
      const settleCheck = recover && localSignal && !playScenes && n === 8 && h.scene === 'podium'
      const settlement = () =>
        p.evaluate(() => {
          const saved = sessionStorage.getItem('chosen-night-host-v1')
          const room = JSON.parse(saved.startsWith('chosen-night-backup-') ? localStorage.getItem(saved) : saved)
          return room.players.map(({ score, mult, delta, bonus }) => [score, mult, delta, bonus])
        })
      if (settleCheck) {
        await p.waitForSelector('.laureates bdi')
        report.settlement = await settlement()
        assert(report.settlement.some(([, mult]) => mult !== 1))
        await reloadHost(h)
        assert.deepEqual(await settlement(), report.settlement)
        await p.waitForSelector('.laureates bdi')
      }
      if (playScenes) {
        const at = Date.now()
        const len = lengths[h.scene]
        await p.waitForFunction((n) => window.playback.some((d) => Math.abs(d - n) < 0.1), len)
        if (h.scene === 'podium') {
          await p.waitForFunction(() => {
            const title = document.querySelector('#headliner')
            return title?.innerText.includes('冠軍') && Number(getComputedStyle(title).opacity) === 1
          })
          report.champions = await p.locator('.laureates bdi').allInnerTexts()
          await p.screenshot({ path: out + '/winner.png' })
          await p.waitForFunction(() => document.querySelector('#story')?.innerText.includes('下一次，換我，替你留一個位子。'))
          await p.screenshot({ path: out + '/epilogue.png' })
        }
        await p.waitForSelector('#stage[data-phase=play][data-seq="' + h.seq + '"]', {
          state: 'detached',
          timeout: 42000,
        })
        console.log('aired', h.scene, Date.now() - at)
        assert(Math.abs(Date.now() - at - len * 1000) < 2300)
      } else await click(p, '#close')
      const next = { draft: 'rank', final: 'standings', podium: 'reveal' }[h.scene] ?? h.kind
      await p.waitForSelector('#stage[data-kind="' + next + '"][data-phase=result]')
      if (settleCheck) {
        assert.deepEqual(await settlement(), report.settlement)
        console.log('podium scores unchanged after reload and reveal', n)
      }
      continue
    }
    if (recover && localSignal && n === 2 && h.kind === 'cube' && !report.editor) {
      await players[0].fill('#value', '12')
      await join(players[1], 1, true)
      await p.getByText('在線 2 / 2', { exact: true }).waitFor()
      assert(await players[0].locator('#value').evaluate((el) => el === document.activeElement))
      report.editor = true
    }
    if (h.kind === 'side' && !report.side) {
      await click(p, '#rules')
      assert.equal(await p.locator('#ruleTitle').innerText(), '選邊站')
      await p.keyboard.press('p')
      await p.keyboard.press('Escape')
      await p.waitForSelector('dialog', { state: 'detached' })
      assert.equal(await p.locator('#pause').innerText(), '繼續')
      await players[0].getByText('主持人暫停中').waitFor()
      assert.equal(await players[0].locator('#submit').count(), 0)
      await click(p, '#pause')
      await Promise.all(players.map((pl) => pl.waitForSelector('#submit')))
    }
    const saved = recover && h.kind === 'side' && !report.side ? Math.floor(n / 2) : 0
    if (saved) {
      await Promise.all(
        players.map(async (pl, i) => {
          await click(pl, '[data-i]')
          if (i < saved) {
            await click(pl, '#submit')
            await pl.waitForSelector('.status')
          }
        }),
      )
      await reloadHost(h)
      await Promise.all(
        players.map(async (pl, i) => {
          if (i < saved) await pl.getByText(/已收到|Received/).waitFor()
          else await pl.waitForSelector('[data-i][aria-pressed=true]')
        }),
      )
    }
    if (h.kind === 'side' && !saved && !report.rejoined) {
      const group = players.slice(0, heavy ? 3 : 1)
      const started = Date.now()
      if (heavy) {
        await click(p, '#pause')
        await players[0].getByText('主持人暫停中').waitFor()
      }
      await Promise.all(group.map((pl, i) => join(pl, i, true)))
      report.rejoined = group.length
      report.rejoinMs = Date.now() - started
      if (heavy) {
        await players[0].getByText('主持人暫停中').waitFor()
        await click(p, '#pause')
      }
      await Promise.all(players.map((pl) => pl.waitForSelector('form[data-seq="' + h.seq + '"] #submit')))
      console.log('rejoined', report.rejoined, report.rejoinMs)
      await players[1].screenshot({ path: out + '/question.png' })
      const initial = await players[0].locator('button[data-i]').count()
      await click(players[0], '[data-i]')
      await click(players[0], '#language')
      await click(players[0], '#rules')
      assert.equal(await players[0].locator('#ruleTitle').innerText(), 'Take a side')
      await click(players[0], '#exitRules')
      assert.equal(await players[0].locator('button[data-i]').count(), initial)
      assert.equal(await players[0].locator('button[aria-pressed=true]').count(), 1)
      await click(players[0], '#language')
    }
    if (n === 8 && h.kind === 'draft') {
      const waiting = await Promise.all(players.map(pl => pl.locator('.draft-list').count()))
      assert.equal(waiting.reduce((a, b) => a + b), n - 1)
    }
    if (h.kind === 'offer') {
      assert.equal(
        (await Promise.all(players.map((pl) => pl.locator('.offers button').count()))).reduce(
          (x, y) => x + y,
          0,
        ),
        3 * teamCount,
      )
    }
    if (h.kind === 'paint') {
      await Promise.all(
        players.map((pl) =>
          pl.waitForFunction(
            () => !document.querySelector('canvas') || !!document.querySelector('#undo'),
            null,
            { timeout: 11000 },
          ),
        ),
      )
    }
    if (recover && localSignal && n === 2 && h.kind === 'paint' && !report.skipped) {
      const artist = (await players[0].locator('#undo').count()) ? 0 : 1
      const canvas = await players[artist].waitForSelector('canvas')
      await join(players[1 - artist], 1 - artist, true)
      await p.getByText('在線 2 / 2', { exact: true }).waitFor()
      assert(await canvas.evaluate((el) => el.isConnected))
      await click(p, '#close')
      await p.click('#skipMissing')
      await p.getByText(/本輪略過/).waitFor()
      await Promise.all(players.map((pl) => pl.getByText(/本隊略過|Your team skipped/).waitFor()))
      report.skipped = true
      continue
    }
    if (recover && localSignal && n === 2 && h.kind === 'art' && !report.unanswered) {
      await click(p, '#close')
      await click(p, '#reveal')
      await join(players[0], 0, true)
      await players[0].getByText(/正解/).waitFor()
      await players[1].locator('form[data-kind=art][data-phase=result] a').waitFor()
      report.unanswered = true
      continue
    }
    if (h.kind === 'art') {
      await Promise.all(
        players.map(async (pl) => {
          if (await pl.locator('#freeze').count()) {
            await click(pl, '#freeze')
            await pl.waitForSelector('#submit', { timeout: 4000 })
          }
        }),
      )
    }
    // Spend one card per team so every effect crosses the real channel. Second try needs two sends.
    if (['mix', 'art'].includes(h.kind) && !(h.kind === 'art' && !heavy))
      await Promise.all(
        players.map(async (pl) => {
          for (const key of ['peek', 'insure', 'clue', 'half', 'focus']) {
            const use = pl.locator('[data-use=' + key + ']')
            if (!(await use.count())) continue
            await use.click()
            await use.waitFor({ state: 'detached' })
            await pl.waitForSelector('#submit')
            if (key === 'peek') await pl.getByText(/他隊已選|Other teams/).waitFor()
            if (key === 'focus') await pl.waitForSelector('#focus[src^="data:image"]')
            report.cards.push(key)
            break
          }
        }),
      )
    // Only the test host knows the randomized answer. Select it for the card checkpoint.
    const cardKey = ['bible', 'mix', 'art'].includes(h.kind)
      ? await p.evaluate(() => {
          const saved = sessionStorage.getItem('chosen-night-host-v1')
          const g = JSON.parse(saved.startsWith('chosen-night-backup-') ? localStorage.getItem(saved) : saved).game
          return g.plan[g.pos + 1]?.kind === 'offer' ? g.plan[g.pos].key : null
        })
      : null
    const before = Date.now()
    const submits = await Promise.all(
      players.map((pl, playerIndex) =>
        pl.evaluate(
          ({ heavy, playerIndex, cardKey, seq }) => {
            const $ = (sel) => document.querySelector(sel)
            // A captain's pick instantly opens the next turn while slower tabs are still scheduled.
            if ($('form')?.dataset.seq !== seq || !$('#submit')) return false
            if ($('#value')) {
              $('#value').value = '12'
              $('#value').dispatchEvent(new Event('input'))
            } else if ($('#undo')) {
              const c = $('canvas'),
                b = c.getBoundingClientRect()
              for (let j = 0; j < (heavy ? 20 : 2); j++) {
                const evt = (type, x, y) =>
                  c.dispatchEvent(
                    new PointerEvent(type, {
                      pointerId: 1,
                      isPrimary: true,
                      clientX: b.x + x,
                      clientY: b.y + y,
                    }),
                  )
                evt('pointerdown', 10, j + 10)
                for (let k = 0; k < 100; k++) evt('pointermove', 10 + k, 10 + j + k)
                evt('lostpointercapture', 10, j + 10)
              }
            } else {
              const opts = [...document.querySelectorAll('[data-i]:not(:disabled)')]
              if (!opts.length) throw Error('no choices')
              const correct = cardKey === null ? null : opts[cardKey]
              if ($('#order')) opts.slice(0, 3).forEach((el) => el.click())
              else (correct || opts[playerIndex % opts.length]).click()
              // A trap asks for a second pick, the player it is aimed at.
              if ($('#untrap')) $('[data-i]').click()
            }
            if ($('#submit').disabled) throw Error('send disabled')
            $('#submit').click()
            return true
          },
          { heavy, playerIndex, cardKey, seq: h.seq },
        ),
      ),
    )
    await Promise.all(
      players.map((pl, i) =>
        submits[i]
          ? pl.waitForFunction(
              (seq) =>
                document.querySelector('form')?.dataset.seq !== seq || !!document.querySelector('.status'),
              h.seq,
              { timeout: 13000 },
            )
          : null,
      ),
    )
    h.sent = submits.filter(Boolean).length + saved
    if (recover && h.kind === 'bible' && !report.bibleRestoreMs) {
      await reloadHost(h)
      await p.getByText('已收 ' + h.sent + ' / ' + h.sent, { exact: true }).waitFor()
    }
    h.ms = Date.now() - before
    report.submissions += h.sent
    if (['pact', 'cube', 'first', 'side', 'mission', 'port', 'memory', 'stake'].includes(h.kind))
      assert.equal(h.sent, n)
    if (h.kind === 'draft') assert.equal(h.sent, 1)
    if (['paint', 'guess', 'bible', 'art', 'mix'].includes(h.kind)) assert.equal(h.sent, teamCount)
    if (h.kind !== 'draft' && (await p.locator('#close').count())) await click(p, '#close')
    await save()
  }
  assert.deepEqual(report.scenes, sceneOrder)
  assert.equal(report.briefs?.[0], 'pact')
  assert(report.briefs.includes('stake'))
  await Promise.all(players.map((pl) => pl.waitForSelector('form[data-kind=end]')))
  if (playScenes && teamCount > 1) {
    const transfers = await p.evaluate(() => window.transfers)
    assert.equal(new Set(transfers).size, n - teamCount)
    assert.equal(transfers.length, n - teamCount)
    report.transfers = transfers.length
    report.handoffs = await p.evaluate(() => window.handoffs)
    assert.equal(report.handoffs, teamCount)
    const consumed = await Promise.all(players.map(pl => pl.evaluate(() => window.spent)))
    report.usedAnimations = consumed.reduce((n, count) => n + count, 0)
    if (report.cards.length) assert(report.usedAnimations >= report.cards.length)
  }
  for (const pl of players) assert.match(await pl.innerText('.settlement'), /押分實得|Net wager/)
  const lists = await Promise.all(players.map((pl) => pl.locator('.ranks div').allInnerTexts()))
  assert.equal(lists[0].length, n)
  for (const list of lists) assert.deepEqual(list, lists[0])
  const projected = []
  do {
    projected.push(
      ...(await p
        .locator('.places div')
        .evaluateAll((rows) => rows.map((r) => [...r.children].map((x) => x.textContent)))),
    )
    if (projected.length < n) await click(p, '#more')
  } while (projected.length < n)
  const phone = await players[0]
    .locator('.ranks div')
    .evaluateAll((rows) =>
      rows.map((r) => [...r.firstChild.textContent.split('　'), r.lastChild.textContent]),
    )
  assert.deepEqual(projected, phone)
  if (playScenes) {
    const winners = projected.filter(([rank]) => Number(rank) === 1).map(([, name]) => name)
    assert.deepEqual(report.champions.sort(), winners.sort())
    for (const pl of players) assert.equal(await pl.evaluate(() => window.playback.length), 0)
  }
  report.compared = projected.length
  for (const [index, [rank, , score]] of projected.entries()) {
    assert.equal(Number(rank), 1 + projected.filter(([, , pts]) => Number(pts) > Number(score)).length)
    if (index) assert(Number(projected[index - 1][2]) >= Number(score))
  }
  report.distinctScores = new Set(projected.map((row) => row[2])).size
  if (heavy) assert(report.distinctScores > 1)
  for (const k of [
    'intro',
    'side',
    'cube',
    'first',
    'port',
    'bible',
    'offer',
    'art',
    'stake',
    'reveal',
  ])
    assert(seen.has(k), k)
  if (localSignal) assert(onlinePeers() >= n + 1)
  assert.equal(report.cardBreaks, 1)
  assert.equal(report.idRequests, 0)
  assert.deepEqual(report.errors, [])

  console.log('complete', report.rounds.length, report.submissions, 'cards', report.cards.join(' '))
  await p.screenshot({ path: out + '/end.png' })
  if (recover && localSignal) {
    const finalPage = await p.locator('.places div').allInnerTexts()
    await p.reload()
    await p.waitForSelector('#stage[data-phase=end]')
    await p.getByText('在線 ' + n + ' / ' + n, { exact: true }).waitFor()
    assert.deepEqual(await p.locator('.places div').allInnerTexts(), finalPage)
    assert.deepEqual(await players[0].locator('.ranks div').allInnerTexts(), lists[0])
    console.log('final ranking restored')
  }
  await click(p, '#finish')
  await p.waitForSelector('#host')
  assert.equal(await p.evaluate(() => sessionStorage.getItem('chosen-night-host-v1') === null), true)
  assert(await p.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('chosen-night-backup-'))))
  report.success = true
} catch (e) {
  console.error(e.message, report.rounds.at(-1), {
    connections: report.connections,
    socketErrors: report.socketErrors,
  })
  throw e
} finally {
  clearTimeout(timeout)
  report.finished = Date.now()
  await save()
  for (const page of [...players, p]) if (!page.isClosed()) await page.close()
  await browser.close()
  console.log('closed')
}
