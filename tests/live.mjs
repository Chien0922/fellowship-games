import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const n = Number(process.argv[2] || 2)
const base = process.argv[3] || 'http://127.0.0.1:4196/'
const heavy = process.argv[4] === 'heavy'
const localSignal = process.argv.includes('--local-signal')
const sockets = new Map()
const out = 'output/live-' + n + (heavy ? '-heavy' : '') + (localSignal ? '-local' : '')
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
  joins: 0,
  idRequests: 0,
  submissions: 0,
  started: Date.now(),
}
const timeout = setTimeout(() => browser.close(), 360000)
async function open(url, i) {
  const p = await browser.newPage({
    viewport: i ? { width: 375, height: 740 } : { width: 1366, height: 768 },
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(27000)
  p.on('dialog', (d) => d.accept())
  p.on('pageerror', (e) => {
    report.errors.push([i, e.message])
    console.error('error', i, e.message.slice(0, 180))
  })
  p.on('crash', () => report.errors.push(['crash', i]))
  p.on('request', (req) => {
    if (new URL(req.url()).pathname === '/peerjs/id') report.idRequests++
  })
  p.on('requestfailed', (req) => console.error(i, req.url().split('?')[0], req.failure()))
  // Isolate signaling outages in repeatable load tests. Data still travels over Chrome WebRTC channels.
  if (localSignal)
    await p.routeWebSocket(
      (url) => url.hostname === '0.peerjs.com',
      (ws) => {
        const src = new URL(ws.url()).searchParams.get('id')
        assert(src)
        sockets.set(src, ws)
        ws.onClose(() => sockets.delete(src))
        ws.onMessage((data) => {
          const packet = JSON.parse(data)
          if (packet.type !== 'HEARTBEAT') sockets.get(packet.dst)?.send(JSON.stringify({ ...packet, src }))
        })
        ws.send(JSON.stringify({ type: 'OPEN' }))
      },
    )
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
  await pl.click('form button')
  const target = reload ? 'form[data-kind]' : '#lobby'
  await pl.waitForSelector(target + ',#again')
  if (await pl.locator('#again').count()) {
    const reason = await pl.locator('h2').innerText()
    if (!/逾時|Timeout|連線|Connection/.test(reason)) throw Error(reason)
    report.retries = (report.retries || 0) + 1
    console.log('retry', i, reason)
    await pl.click('#again')
    await pl.fill('[name=nick]', 'Demo' + i)
    await pl.selectOption('[name=gender]', i % 3 === 1 ? 'f' : 'm')
    await pl.click('form button')
  }
  await pl.waitForSelector(target)
}
try {
  await p.screenshot({ path: out + '/home.png' })
  await p.click('#host')
  await p.waitForSelector('code,#again')
  if (await p.locator('#again').count()) {
    report.hostRetry = true
    await p.click('#again')
    await p.click('#host')
  }
  await p.waitForSelector('code')
  const href = await p.locator('a').first().getAttribute('href')
  console.log('opened', n)
  for (let i = 0; i < n; i++) {
    const pl = await open(i ? href : base, i + 1)
    players.push(pl)
    await pl.waitForSelector('[name=nick]')
    if (!i) await pl.screenshot({ path: out + '/join.png' })
    if (!i) await pl.fill('[name=room]', await p.locator('code').innerText())
    pl.on('console', (m) => {
      if (m.type() === 'error') console.log('browser', i, m.text().split('://')[0].slice(0, 40))
    })
  }
  for (let i = 0; i < n; i += 5)
    await Promise.all(
      players.slice(i, i + 5).map(async (pl, j) => {
        try {
          await join(pl, i + j)
          report.joins++
          if (report.joins % 5 === 0) console.log('seats', report.joins)
        } catch (e) {
          console.log('failed', i + j, (await pl.locator('body').innerText()).slice(0, 110))
          throw e
        }
      }),
    )
  console.log('joined', report.joins)
  await p.screenshot({ path: out + '/lobby.png' })
  await click(p, '#start')
  const seen = new Set()
  for (let step = 0; step < 170; step++) {
    const h = await p.evaluate(() => ({
      kind: document.querySelector('#stage')?.dataset.kind,
      phase: document.querySelector('#stage')?.dataset.phase,
      seq: document.querySelector('#stage')?.dataset.seq,
    }))
    if (!h.kind) throw Error('no round')
    if (h.phase === 'end') break
    report.rounds.push(h)
    if (!seen.has(h.kind)) {
      console.log(step, h.kind)
      seen.add(h.kind)
      await p.screenshot({ path: out + '/' + h.kind + '.png' })
    }
    if (h.phase === 'result') {
      if (h.kind === 'side' && !report.side) {
        await players[0].waitForSelector('form[data-phase=result][data-kind=side] a')
        await players[0].screenshot({ path: out + '/answer.png' })
        await p.screenshot({ path: out + '/answer-host.png' })
        report.side = true
      }
      await click(p, '#next')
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
    if (h.kind === 'mission') {
      await click(p, '#pause')
      await players[0].getByText('主持人暫停中').waitFor()
      assert.equal(await players[0].locator('#submit').count(), 0)
      await click(p, '#pause')
      await Promise.all(players.map((pl) => pl.waitForSelector('#submit')))
    }
    if (h.kind === 'side' && !report.rejoined) {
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
      assert.equal(await players[0].locator('button[data-i]').count(), initial)
      assert.equal(await players[0].locator('button[aria-pressed=true]').count(), 1)
      await click(players[0], '#language')
    }
    if (h.kind === 'offer') {
      assert.equal(
        (await Promise.all(players.map((pl) => pl.locator('.offers button').count()))).reduce(
          (x, y) => x + y,
          0,
        ),
        n === 30 ? 18 : 3,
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
    const before = Date.now()
    const submits = await Promise.all(
      players.map((pl, playerIndex) =>
        pl.evaluate(
          ({ heavy, playerIndex }) => {
            const $ = (sel) => document.querySelector(sel)
            if (!$('#submit')) return false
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
              const correct = opts.find(
                (b) =>
                  b.innerText.includes('使者') ||
                  b.innerText.includes('God’s angel') ||
                  b.innerText.includes('鴿子') ||
                  b.innerText.includes('Dove'),
              )
              if ($('#order')) opts.slice(0, 3).forEach((el) => el.click())
              else (correct || opts[playerIndex % opts.length]).click()
            }
            if ($('#submit').disabled) throw Error('send disabled')
            $('#submit').click()
            return true
          },
          { heavy, playerIndex },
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
    h.sent = submits.filter(Boolean).length
    h.ms = Date.now() - before
    report.submissions += h.sent
    if (['cube', 'first', 'side', 'mission', 'port', 'memory', 'stake'].includes(h.kind))
      assert.equal(h.sent, n)
    if (h.kind === 'draft') assert.equal(h.sent, 1)
    if (['paint', 'guess', 'bible', 'art', 'mix'].includes(h.kind)) assert.equal(h.sent, n === 30 ? 6 : 1)
    if (h.kind !== 'draft' && (await p.locator('#close').count())) await click(p, '#close')
    await save()
  }
  await Promise.all(players.map((pl) => pl.waitForSelector('form[data-kind=end]')))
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
  report.compared = projected.length
  for (const [index, [rank, , score]] of projected.entries()) {
    assert.equal(Number(rank), 1 + projected.filter(([, , pts]) => Number(pts) > Number(score)).length)
    if (index) assert(Number(projected[index - 1][2]) >= Number(score))
  }
  report.distinctScores = new Set(projected.map((row) => row[2])).size
  if (heavy) assert(report.distinctScores > 1)
  for (const k of [
    'intro',
    'mission',
    'cube',
    'watch',
    'memory',
    'first',
    'port',
    'bible',
    'offer',
    'art',
    'paint',
    'guess',
    'mix',
    'stake',
    'reveal',
  ])
    assert(seen.has(k), k)
  if (localSignal) assert(sockets.size >= n + 1)
  assert.equal(report.idRequests, 0)
  assert.deepEqual(report.errors, [])

  console.log('complete', report.rounds.length, report.submissions)
  await p.screenshot({ path: out + '/end.png' })
  await click(p, '#finish')
  await p.waitForSelector('#host')
  report.success = true
} catch (e) {
  console.error(
    e.message,
    report.rounds.at(-1),
    await p
      .locator('body')
      .innerText()
      .catch(() => ''),
  )
  throw e
} finally {
  clearTimeout(timeout)
  report.finished = Date.now()
  await save()
  for (const page of [...players, p]) if (!page.isClosed()) await page.close()
  await browser.close()
  console.log('closed')
}
