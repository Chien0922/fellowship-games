import test from 'node:test'
import assert from 'node:assert/strict'
import {
  create,
  receive,
  advance,
  eligible,
  submit,
  seal,
  reveal,
  pause,
  screen,
  retryPaint,
} from '../src/engine.js'
import { mobile } from '../src/views.js'
import { sizes } from '../src/draft.js'
import { privatePack, sides, scripture, mixed, paintings, refs, cards } from '../src/deck.js'
const room = (n = 8, m = Math.floor(n / 2)) =>
  create(
    Array.from({ length: n }, (_, i) => ({ online: true, name: 'P' + i, gender: i < m ? 'm' : 'f' })),
    [],
    () => 0,
  )
let nextId = 0
const answer = (g, id, value, type = 'submit') =>
  submit(g, id, { type, seq: g.seq, uid: String(++nextId), value })
function close(g) {
  assert(seal(g))
  assert(reveal(g))
  assert(!reveal(g))
}
function start(g, k) {
  while (g.r.kind !== k) {
    if (g.phase === 'play') close(g)
    assert(advance(g, sizes(g.players.length)[0]))
  }
}
test('wrong phase, identity, pause, receipt and late answer', () => {
  const g = room()
  start(g, 'mission')
  const a = { type: 'submit', seq: g.seq, value: 1, uid: 'one' }
  assert(!submit(g, 1, a))
  assert(!submit(g, 99, a))
  pause(g)
  assert(!submit(g, 0, a))
  pause(g)
  assert(!submit(g, 0, a))
  a.uid = 'fresh'
  assert(submit(g, 0, a))
  assert(submit(g, 0, a))
  assert(!submit(g, 0, { ...a, value: 2 }))
  assert(!answer(g, 0, 2))
  assert.equal(g.answers.size, 1)
  g.clock = () => 30000
  assert(!answer(g, 1, 0))
  close(g)
  advance(g)
  assert(submit(g, 0, a))
  assert.equal(g.answers.size, 0)
  assert(!submit(g, 0, { ...a, uid: 'stale' }))
})
test('private pack rejects invalid bilingual pairs and duplicate choices', () => {
  const item = {
    question: ['題', 'Q'],
    choices: [
      ['甲', 'A'],
      ['乙', 'B'],
    ],
    explanation: ['解', 'why'],
    source: ['例', 'demo'],
  }
  assert.equal(privatePack([item]).length, 1)
  assert.throws(() => privatePack([{ ...item, source: ['缺'] }]))
  assert.throws(() =>
    privatePack([
      {
        ...item,
        choices: [
          ['甲', 'A'],
          ['甲', 'B'],
        ],
      },
    ]),
  )
})
test('every allowed attendance, team count and gender split stays feasible through the final pick', () => {
  let cases = 0,
    picks = 0
  for (let n = 8; n <= 40; n++)
    for (let m = 0; m <= n; m++)
      for (const k of sizes(n)) {
        cases++
        const g = room(n, m)
        start(g, 'rank')
        g.players.forEach((p) => (p.score = p.id))
        assert(advance(g, k))
        while (g.r.kind === 'draft') {
          const t = g.r.pick.index,
            id = g.teams[t].ids[0],
            p = screen(g, id)
          assert(!answer(g, (id + 1) % n, p.legal[0]))
          const blocked = p.free.find((x) => !p.legal.includes(x))
          if (blocked !== undefined) assert(!answer(g, id, blocked))
          assert(answer(g, id, p.legal.at(-1)))
          picks++
          close(g)
          advance(g)
        }
        assert.equal(new Set(g.teams.flatMap((t) => t.ids)).size, n)
        for (const key of ['m', 'f', 'all']) {
          const counts = g.teams.map(
            (t) => t.ids.filter((id) => key === 'all' || g.players[id].gender === key).length,
          )
          assert(Math.max(...counts) - Math.min(...counts) <= 1)
        }
      }
  assert.deepEqual([cases, picks], [2069, 49336])
})
test('closed answers and private mission are never projected early', () => {
  const g = room()
  start(g, 'mission')
  answer(g, 0, 'observe')
  close(g)
  assert(!JSON.stringify(screen(g, 1)).includes('observe'))
  start(g, 'side')
  answer(g, 0, g.r.key)
  seal(g)
  for (const i of [null, 1, 0]) {
    const v = screen(g, i)
    assert(!('key' in v || 'why' in v || 'value' in v))
  }
  reveal(g)
  assert.equal(screen(g, 0).gain, 20)
})
test('relay secrecy, reset and guesses', () => {
  const g = room()
  start(g, 'paint')
  const p = g.players.find((p) => eligible(g, p)),
    other = g.players.find((q) => q.team === p.team && p !== q)
  assert(screen(g, p.id).prompt)
  assert(!screen(g, other.id).prompt)
  assert(!screen(g).prompt)
  assert(!answer(g, p.id, [[[501, 4]]]))
  assert(
    answer(g, p.id, [
      [
        [10, 10],
        [20, 30],
      ],
    ]),
  )
  seal(g)
  assert.equal(g.phase, 'retry')
  assert(retryPaint(g))
  assert(screen(g, p.id).done)
})
test('all chapters, all ages of rooms, ledgers and no redraw on final', () => {
  for (const n of [2, 3, 4, 7, 8, 17, 27, 30, 33, 40]) {
    const g = room(n)
    while (g.phase !== 'end') {
      if (g.phase === 'play') {
        const r = g.r
        if (r.kind === 'paint' && r.leg > 0) g.deadline -= 10000
        for (const p of g.players.filter((p) => eligible(g, p))) {
          const t = g.teams[p.team]
          if (r.kind === 'art') assert(answer(g, p.id, null, 'lock'))
          const value =
            {
              mission: 'observe',
              first: p.id % 5,
              port: 4,
              draft: r.pick?.ids[0],
              offer: t?.offer?.[0],
              paint: [
                [
                  [1, 2],
                  [3, 4],
                ],
              ],
              guess: t?.options?.indexOf(t.word),
              stake: 0,
            }[r.kind] ?? r.key
          assert(answer(g, p.id, value), r.kind)
        }
        close(g)
      }
      assert(advance(g, sizes(n)[0]))
    }
    for (const p of g.players) {
      assert.equal(p.score, 300 + 12 + 500 + 60)
      assert.equal(screen(g, p.id).final.rank, 1)
      assert.equal(g.teams[p.team].cards.length, 2)
    }
    assert(!advance(g))
  }
})
test('captain absence never transfers pick, relay artist cannot take over as guesser', () => {
  const g = room()
  start(g, 'draft')
  close(g)
  advance(g)
  const team = g.teams[g.r.pick.index]
  team.ids.push(g.r.pick.ids[0])
  g.players[team.ids[0]].online = false
  assert(!eligible(g, g.players[team.ids[1]]))
  const h = room()
  start(h, 'paint')
  const t = h.teams[0],
    artist = t.line[0]
  assert(screen(h, artist).prompt)
  for (let i = 0; i < 3; i++) {
    h.deadline -= 10000
    for (const p of h.players.filter((p) => eligible(h, p)))
      answer(h, p.id, [
        [
          [1, 2],
          [3, 4],
        ],
      ])
    close(h)
    advance(h)
  }
  h.players[t.line.at(-1)].online = false
  assert(!eligible(h, h.players[artist]))
})
test('void final cube immediately rescales scores', () => {
  const g = room()
  start(g, 'cube')
  for (let i = 0; i < 3; i++) {
    answer(g, 0, g.r.key)
    close(g)
    advance(g)
  }
  seal(g)
  reveal(g, true)
  assert.equal(g.players[0].score, 100)
})
const stroke = [
  [
    [1, 2],
    [3, 4],
  ],
]
function draw(g) {
  g.deadline -= 10000
  for (const p of g.players.filter((p) => eligible(g, p))) assert(answer(g, p.id, stroke))
  close(g)
  advance(g)
}
test('a substitute who saw the prompt cannot return to guess', () => {
  const g = room(10)
  start(g, 'paint')
  const t = g.teams[0],
    first = g.players[t.line[0]],
    sub = t.ids[4]
  first.online = false
  assert(screen(g, sub).prompt)
  draw(g)
  first.online = true
  draw(g)
  draw(g)
  g.players[t.line[3]].online = false
  assert(!screen(g, sub).can)
})
test('retrying another team’s missing drawing does not refund a used card', () => {
  const g = room()
  start(g, 'paint')
  draw(g)
  const t = g.teams[0],
    id = t.line[1]
  t.cards = ['replay']
  assert(answer(g, id, 'replay', 'use'))
  g.deadline -= 10000
  assert(answer(g, id, stroke))
  seal(g)
  retryPaint(g)
  assert.deepEqual(t.cards, [])
})
test('rotation skips offline players without repeating the last sender', () => {
  const g = room()
  start(g, 'paint')
  for (let i = 0; i < 2; i++) {
    draw(g)
    draw(g)
    draw(g)
    close(g)
    advance(g)
  }
  const t = g.teams[0]
  const senders = () => t.ids.filter((id) => screen(g, id).can)
  assert.deepEqual(senders(), [t.ids[0]])
  close(g)
  g.players[t.ids[3]].online = false
  advance(g)
  assert.deepEqual(senders(), [t.ids[1]])
  for (const id of t.ids.slice(0, 2)) g.players[id].online = false
  assert.deepEqual(senders(), [t.ids[2]])
})
test('offline and zero point stakes are zero at sealing', () => {
  const g = room(2)
  start(g, 'cube')
  answer(g, 0, g.r.key)
  start(g, 'paint')
  draw(g)
  close(g)
  advance(g)
  draw(g)
  close(g)
  advance(g)
  start(g, 'stake')
  assert(answer(g, 0, 20))
  g.players[0].online = false
  seal(g)
  g.players[0].online = true
  reveal(g)
  assert.deepEqual(
    g.players.map((p) => p.bet),
    [0, 0],
  )
})
test('offers are earned, unique, stable on reconnect and claimed only once', () => {
  const g = room()
  start(g, 'bible')
  for (let n = 0; n < 3; n++) {
    close(g)
    advance(g)
  }
  const [a, b] = g.teams
  const actor = a.ids.find((id) => eligible(g, g.players[id]))
  assert(answer(g, actor, g.r.key))
  close(g)
  advance(g)
  const [captain, other] = a.ids
  const offer = screen(g, captain).offer
  assert.equal(new Set(offer).size, 3)
  assert.deepEqual(screen(g, other).offer, offer)
  assert.deepEqual(screen(g, b.ids[0]).offer, [])
  assert(!answer(g, other, offer[0]))
  assert(answer(g, captain, offer[1]))
  assert(!answer(g, captain, offer[2]))
  close(g)
  assert.deepEqual(a.cards, [offer[1]])
  assert.deepEqual(b.cards, [])
})
test('each card affects only its own team, within a single round', () => {
  for (const card of ['cut', 'half', 'retry', 'focus', 'ref', 'clue']) {
    const g = room()
    start(g, 'art')
    const [a, b] = g.teams
    const id = a.ids[0]
    a.cards = [card]
    if (card === 'focus') assert(answer(g, id, card, 'use'))
    assert(!screen(g, id).options)
    assert(answer(g, id, null, 'lock'))
    if (card !== 'focus') assert(answer(g, id, card, 'use'))
    assert(!answer(g, id, card, 'use'))
    const s = screen(g, id)
    if (['cut', 'half'].includes(card)) {
      assert.equal(s.disabled.length, card === 'cut' ? 1 : 2)
      assert(!s.disabled.includes(g.r.key))
      assert(!answer(g, id, s.disabled[0]))
    }
    if (card === 'clue') assert(s.hint)
    if (card === 'ref') assert(s.ref)
    const away = screen(g, b.ids[0])
    assert(!away.hint && !away.ref && !away.used && !away.options)
    if (card === 'retry') {
      const wrong = (g.r.key + 1) % 4
      assert(answer(g, id, wrong))
      assert(!answer(g, id, wrong))
      assert(!screen(g, id).done)
    }
    assert(answer(g, id, g.r.key))
    assert(!answer(g, id, g.r.key))
    assert(seal(g))
    assert(reveal(g, true))
    assert.deepEqual(a.cards, [card])
  }
})
test('mosaic clock pauses and separately enforces each lock deadline', () => {
  const g = room()
  start(g, 'art')
  const [a, b] = g.teams.map((t) => t.ids[0])
  g.deadline -= 4000
  assert(answer(g, a, null, 'lock'))
  assert.equal(screen(g, a).pts, 80)
  pause(g)
  g.clock = () => 10000
  assert.equal(screen(g, a).answerLeft, 5000)
  pause(g)
  g.deadline -= 5000
  assert(!answer(g, a, g.r.key))
  g.deadline -= 10000
  assert(!answer(g, b, null, 'lock'))
})
test('distributed clues stay complete when a player leaves', () => {
  const g = room()
  start(g, 'bible')
  for (const t of g.teams) {
    g.players[t.ids[0]].online = false
    const clues = t.ids.slice(1).flatMap((id) => screen(g, id).clues)
    assert.deepEqual(new Set(clues), new Set(g.r.clues))
    assert(!screen(g).clues)
  }
})
test('rejected retries cannot become actions, successful draft retry cannot pick twice', () => {
  const g = room()
  start(g, 'draft')
  const id = g.teams[g.r.pick.index].ids[0]
  const pick = { type: 'submit', value: g.r.pick.ids[0], seq: g.seq, uid: 'draft' }
  pause(g)
  assert.equal(receive(g, id, pick), 'WRONG_PHASE')
  pause(g)
  assert.equal(receive(g, id, pick), 'WRONG_PHASE')
  assert.equal(g.answers.size, 0)
  const next = { ...pick, uid: 'next' }
  assert.equal(receive(g, id, next), null)
  close(g)
  advance(g)
  assert.equal(receive(g, id, next), null)
  assert.equal(g.answers.size, 0)
  assert.equal(receive(g, id, { ...next, seq: g.seq }), 'DUPLICATE')
})
test('mosaic lock deadline has an explicit late reason', () => {
  const g = room()
  start(g, 'art')
  g.deadline -= 19000
  assert.equal(receive(g, g.teams[0].ids[0], { seq: g.seq, uid: 'late', type: 'lock', value: null }), 'LATE')
})
test('both languages share one answer, explanation and reference across the public deck', () => {
  const pair = (v) =>
    assert(Array.isArray(v) && v.length === 2 && v.every((t) => typeof t === 'string' && t.trim()))
  const all = [...sides(), ...scripture(), ...paintings(), ...mixed()]
  assert.equal(all.length, 23)
  for (const q of all) {
    pair(q.q)
    pair(q.why)
    pair(q.options[q.key])
    q.options.forEach(pair)
    if (q.hint) pair(q.hint)
    for (const i of [0, 1]) assert.equal(new Set(q.options.map((a) => a[i])).size, q.options.length)
    if (q.ref) assert(Object.hasOwn(refs, q.ref))
  }
  assert.equal(new Set(all.map((q) => q.ref).filter(Boolean)).size, 15)
  Object.values(cards).forEach(pair)
})

test('a missing artist can sit out one relay without blocking other teams or the finale', () => {
  for (const n of [8, 30]) {
    const g = room(n)
    start(g, 'paint')
    const [a, b] = g.teams
    draw(g)
    const offline = [a.line[1], ...a.ids.filter((id) => !a.line.includes(id))]
    for (const id of offline) g.players[id].online = false
    g.deadline -= 10000
    for (const p of g.players.filter((p) => eligible(g, p))) assert(answer(g, p.id, stroke))
    assert(seal(g))
    assert.equal(g.phase, 'retry')
    assert(retryPaint(g))
    assert.deepEqual(g.answers.get(b.id), stroke)
    assert(seal(g))
    assert(retryPaint(g, true))
    assert.equal(g.r.leg, 2)
    assert(!retryPaint(g, true))
    for (const id of offline) g.players[id].online = true
    assert.equal(screen(g).total, g.teams.length - 1)
    assert(!answer(g, a.line[2], stroke))
    draw(g)
    assert.equal(g.r.kind, 'guess')
    assert(!screen(g, a.line[3]).image)
    assert(!answer(g, a.line[3], a.options.indexOf(a.word)))
    assert(answer(g, b.line[3], b.options.indexOf(b.word)))
    close(g)
    assert.equal(a.score, 0)
    assert.equal(b.score, 50)
    assert.equal(screen(g).chains[1].images.length, 3)
    assert(advance(g))
    assert(screen(g, a.line[0]).prompt)
    draw(g)
    draw(g)
    draw(g)
    close(g)
    start(g, 'end')
    assert.equal(g.phase, 'end')
  }
})

test('host can confirm a short team before a relay or skip when nobody can draw', () => {
  const g = room()
  start(g, 'art')
  for (let i = 0; i < 4; i++) {
    close(g)
    if (i < 3) assert(advance(g))
  }
  for (const id of g.teams[0].ids.slice(1)) g.players[id].online = false
  assert(!advance(g))
  assert(advance(g, undefined, false, true))
  assert.equal(screen(g).total, 1)
  assert(seal(g))
  assert(retryPaint(g, true))
  assert.equal(g.r.kind, 'guess')
  assert.equal(g.phase, 'result')
  assert.deepEqual(g.gains, [0, 0])
  for (const p of g.players) p.online = false
  assert(!advance(g))
  assert(advance(g, undefined, false, true))
  assert.equal(g.phase, 'result')
  assert.deepEqual(g.gains, [0, 0])
  assert(advance(g))
  assert.equal(g.r.kind, 'mix')
})

test('unanswered questions render in both languages when PeerJS transmits a missing value as null', () => {
  const g = room()
  g.plan = g.plan.filter((r) => r.kind !== 'relay')
  for (const kind of ['side', 'port', 'bible', 'art', 'mix']) {
    start(g, kind)
    close(g)
    const s = screen(g, 0)
    assert.equal(s.value, undefined)
    for (const lang of [false, true]) {
      const html = mobile({ ...s, value: null }, lang, {})
      assert.match(html, lang ? /Waiting for host/ : /等待下一步/)
      assert.doesNotMatch(html, /已選|最終選擇|Your pick|Final choice|undefined/)
      if (s.options) {
        assert.match(html, lang ? /Answer/ : /正解/)
        assert.match(mobile({ ...s, value: 0 }, lang, {}), lang ? /Your pick/ : /已選/)
      }
    }
  }
})
