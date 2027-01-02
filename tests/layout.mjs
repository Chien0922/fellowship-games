import { chromium, webkit } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { create, createParty, createNight, openChoices, screen, advance, submit, eligible, seal, reveal } from '../src/engine.js'
import { hans } from '../src/hans.js'
import { drawHans } from '../src/deck.js'
import { mobile, board, pageCount, mark } from '../src/views.js'
const browser = process.env.WEBKIT ? await webkit.launch({ executablePath: process.env.WEBKIT }) : await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
const p = await browser.newPage({ reducedMotion: 'reduce' })
const party = process.argv.includes('--party')
const start = party ? createParty : process.argv.includes('--short') ? createNight : create
const g = start(
  Array.from({ length: 40 }, (_, i) => ({
    online: true,
    name: '投影測試' + String(i + 1),
    gender: i % 2 ? 'm' : 'f',
  })),
  [],
  () => 0,
)
const stages = [],
  phones = []
function collect() {
  const s = screen(g)
  for (let i = 0; i < pageCount(s); i++) stages.push([s.kind, s.phase, board(s, i)])
  const actors = g.players.filter((p) => eligible(g, p))
  for (const id of new Set([0, actors[0]?.id ?? 0])) {
    for (const en of [false, true])
      phones.push([s.kind, s.phase, mobile(screen(g, id), en, { selection: [], lines: [], number: '' })])
    // With forty in the room, the list of people to trap is the longest choice there is.
    if (s.kind === 'pact' && s.phase === 'play' && !s.brief)
      phones.push([s.kind, 'trap', mobile(screen(g, id), false, { selection: [], trap: true })])
  }
}
while (true) {
  collect()
  if (g.phase === 'end') break
  while (openChoices(g)) collect()
  if (party && g.r.kind === 'bible') { g.deadline -= 14100; collect() }
  if (g.phase === 'play') {
    if (g.r.kind === 'paint' && g.r.leg) g.deadline -= 10000
    for (const p of g.players.filter((p) => eligible(g, p))) {
      const r = g.r,
        t = g.teams[p.team]
      const value =
        {
          mission: 'observe',
          pact: 'shield',
          first: 4,
          port: 4,
          draft: r.pick?.ids[0],
          offer: t?.offer?.[0],
          paint: [
            [
              ...(party ? [[2,9]] : []),
              [1, 2],
              [3, 4],
            ],
          ],
          guess: party ? t?.word?.[0] : 0,
          stake: 0,
        }[r.kind] ?? r.key
      assert(submit(g, p.id, { type: 'submit', value, seq: g.seq, uid: 'test' + g.seq }))
    }
    assert(seal(g))
    assert(reveal(g))
    if (['cube', 'port', 'memory', 'bible', 'mix', 'guess', 'side', 'art'].includes(g.r.kind)) collect()
  }
  assert(advance(g, 8))
}
// Every new card message at its longest, whatever this draw dealt.
for (const patch of [
  { used: 'double' },
  { used: 'insure' },
  { used: 'peek', peek: [7, 7, 7, 7] },
  { allowed: ['half', 'insure', 'peek'] },
  { phase: 'result', unlock: true, gift: 'double', correct: false, gain: -20, awarded: -20, arm: true },
  { phase: 'result', armed: true, gain: 12, awarded: 12, correct: false },
])
  for (const lang of [false, true])
    phones.push([
      'mix',
      patch.phase ?? 'play',
      mobile(
        {
          ...drawHans(hans[0]),
          kind: 'mix',
          scoringVersion: 4,
          phase: 'play',
          can: true,
          mine: { name: '測試', score: 0, team: 0, cards: ['double', 'peek', 'insure'] },
          ...patch,
        },
        lang,
        { selection: [] },
      ),
    ])
// Check every translation in play and reveal, independent of the random draw.
for (const row of hans) {
  const q = drawHans(row)
  for (const phase of ['play', 'result']) {
    const s = {
      ...q,
      kind: 'bible',
      scoringVersion: 4,
      round: '4/4',
      unlock: true,
      phase,
      can: true,
      ref: q.citation,
      verse: q.ref,
      distribution: [8, 9, 8, 5],
      qualified: 6,
      mine: { name: '測試', score: 0, team: 0 },
    }
    // Ten teams at once is the widest double notice.
    const all = Array.from({ length: 10 }, (_, i) => i)
    stages.push(['bible', phase, board(s)], ['mix', phase, board({ ...s, arming: all.slice(5), doubled: all.slice(0, 5) })])
    for (const lang of [false, true]) phones.push(['bible', phase, mobile(s, lang, { selection: [] })])
  }
}
try {
  await p.setContent('<!doctype html><main id="app"></main>')
  for (const file of ['stage.css', 'style.css', 'order.css'])
    await p.addStyleTag({ content: await readFile('dist/' + file, 'utf8') })
  const turn = { scoringVersion: 5, phase: 'play', can: true, mine: { name: '小禾', score: 0 } }
  const cases = [
    { ...turn, kind: 'port', original: 0, initial: [2, 2, 2, 1, 1], limits: [1, 1, 2, 3] },
    ...['half', 'focus'].map(card => ({
      ...turn, kind: 'art', lastArt: card === 'focus', mine: { ...turn.mine, cards: [card] },
      rep: '小禾', allowed: [card], q: ['這幅畫描繪哪個故事？'],
      options: [['耶穌被釘十字架'], ['耶穌被安葬'], ['耶穌復活'], ['耶穌背十字架']],
    })),
  ]
  for (const state of cases) {
    const content = mobile(state, false, { selection: [] })
    for (const height of [568, 620, 666, 714]) {
      await p.setViewportSize({ width: 402, height })
      await p.locator('#app').evaluate((app, html) => { app.innerHTML = html; window.scrollTo(0, 0) },
        '<aside id="player"><header>' + mark + '<time>25s</time><button>玩法</button><button>English</button></header>' +
        '<form data-kind="' + state.kind + '">' + content + '</form></aside>')
      const last = p.locator('[data-i]').last()
      assert(await last.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) &&
          r.bottom <= document.querySelector('.dock').getBoundingClientRect().top
      }), state.kind + ' 末項被遮住，高度 ' + height)
    }
  }
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [320, 660],
    [375, 740],
    [430, 930],
    [740, 375],
  ]) {
    await p.setViewportSize({ width, height })
    const desktop = width >= 1280
    const rows = desktop ? stages : phones
    const bad = await p.evaluate(
      ({ desktop, rows }) => {
        const app = document.querySelector('#app'),
          bad = []
        for (const [kind, phase, html] of rows) {
          app.innerHTML = desktop
            ? '<article id="stage" data-kind="' + kind + '">' + html + '</article><footer></footer>'
            : '<aside id="player"><form data-kind="' + kind + '">' + html + '</form></aside>'
          const root = app.firstChild
          // The board hides overflow, so a clipped status line has to be measured on the board itself.
          const inner = root.querySelector('.board')
          if (
            root.scrollWidth > root.clientWidth + 1 ||
            document.documentElement.scrollWidth > innerWidth ||
            (desktop &&
              (root.scrollHeight > root.clientHeight + 1 ||
                (inner && inner.scrollHeight > inner.clientHeight + 1) ||
                document.documentElement.scrollHeight > innerHeight))
          )
            bad.push([
              kind,
              phase,
              root.scrollWidth - root.clientWidth,
              root.scrollHeight - root.clientHeight,
              inner && inner.scrollHeight - inner.clientHeight,
            ])
        }
        return bad
      },
      { desktop, rows },
    )
    console.log(width, rows.length, bad.length, bad.slice(0, 4))
    assert.equal(bad.length, 0)
  }
  // On a short phone the send button must be on screen as soon as an answer is picked.
  if (party) for (const [width, height] of [[320, 568], [375, 553], [390, 664]]) {
    await p.setViewportSize({ width, height })
    const lost = await p.evaluate((rows) => {
      const app = document.querySelector('#app'), lost = new Set()
      for (const [kind, , html] of rows) {
        app.innerHTML = '<aside id="player"><form data-kind="' + kind + '">' + html + '</form></aside>'
        const send = app.querySelector('.choices-live + .dock #submit')
        if (!send) continue
        for (const option of app.querySelectorAll('.option:not(:disabled)')) {
          option.setAttribute('aria-pressed', 'true')
          window.scrollTo(0, 0)
          if (send.getBoundingClientRect().bottom > innerHeight + 1) lost.add(kind)
          option.setAttribute('aria-pressed', 'false')
        }
      }
      return [...lost]
    }, phones)
    assert.deepEqual(lost, [], 'send button below the fold at ' + width + '×' + height)
  }
  if (party) {
    const examples = phones.filter(([kind, , html]) =>
      ['order', 'paint', 'guess'].includes(kind) && html.includes('id="submit"'))
    assert.deepEqual([...new Set(examples.map(row => row[0]))].sort(), ['guess', 'order', 'paint'])
    for (const [width, height] of [[320,568], [375,553], [390,844], [430,932], [740,375]]) {
      await p.setViewportSize({width, height})
      const failures = await p.evaluate(({examples, mark}) => {
        const issues = new Set()
        for (const [kind, phase, html] of examples) {
          document.querySelector('#app').innerHTML =
            '<aside id="player"><header>' + mark + '<time>25</time><button>Rules</button><button>English</button></header>' +
            '<form data-kind="' + kind + '" data-phase="' + phase + '">' + html + '</form></aside>'
          window.scrollTo(0,0)
          for (const el of document.querySelectorAll('#submit, .paintbox button, #guessText')) {
            const rect = el.getBoundingClientRect()
            if (rect.width < 44 || rect.height < 44) issues.add(kind + ' small target')
            if (rect.bottom > innerHeight + 1 || rect.top < 0) issues.add(kind + ' off screen')
          }
        }
        return [...issues]
      }, {examples, mark})
      assert.deepEqual(failures, [], 'touch controls at ' + width + '×' + height)
    }
  }
} finally {
  await browser.close()
}
