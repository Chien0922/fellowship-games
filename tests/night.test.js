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
  trimTarget,
  trimRound,
  riskDelta,
} from '../src/engine.js'
import { mobile, board } from '../src/views.js'
import { sizes } from '../src/draft.js'
import { hans } from '../src/hans.js'
import {
  drawHans,
  roundDeck,
  alternates,
  privatePack,
  sides,
  scripture,
  mixed,
  paintings,
  refs,
  cards,
} from '../src/deck.js'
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
test('個人題已收和應收不因斷線而跳動，改選只計入首輪已選者', () => {
  const g = room(3)
  start(g, 'cube')
  for (const id of [0, 1]) assert(answer(g, id, g.r.key))
  g.players[0].online = false
  assert.match(board(screen(g)), /Received\s+2 \/ 3/)
  g.players[2].online = false
  assert.equal(screen(g).total, 3)
  assert(!answer(g, 2, 1))
  g.players[2].online = true
  assert(answer(g, 2, g.r.key))
  assert.match(board(screen(g)), /Received\s+3 \/ 3/)
  g.players[0].online = true
  assert(screen(g, 0).done)
  start(g, 'watch')
  assert.equal(screen(g).total, 0)
  start(g, 'first')
  assert(answer(g, 1, 0))
  close(g)
  assert(advance(g))
  g.players[1].online = false
  assert.equal(screen(g).total, 1)
  assert(!eligible(g, g.players[2]))
})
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
      assert.equal(p.score, 300 + 20 + 500 + 60)
      assert.equal(screen(g, p.id).final.rank, 1)
      assert.equal(g.teams[p.team].cards.length, 3)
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
test('sealing keeps a submitted stake after disconnect and leaves zero points at zero', () => {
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
    [20, 0],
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
  assert.equal(b.cards.length, 1)
})
test('each card affects only its own team, within a single round', () => {
  for (const card of ['cut', 'half', 'retry', 'focus', 'ref', 'clue']) {
    const g = room()
    g.scoringVersion = 2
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
  g.scoringVersion = 2
  start(g, 'art')
  g.duration = 24000
  g.deadline = 24000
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
  g.scoringVersion = 2
  start(g, 'art')
  g.duration = 24000
  g.deadline = 24000 - 19000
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

test('Hans deck has 60 complete bilingual answers and consistent shuffled keys', () => {
  assert.deepEqual(
    hans.map((q) => q.id).sort((a, b) => a - b),
    Array.from({ length: 60 }, (_, i) => i + 1),
  )
  for (const row of hans) {
    const q = drawHans(row)
    assert.equal(q.citation, row.citation)
    assert(q.citation && refs[q.ref])
    assert.deepEqual(q.options[q.key], row.options[0])
    assert.equal(q.options.length, 4)
    for (const pair of [q.q, q.why, q.hint, ...q.options]) {
      assert.equal(pair.length, 2)
      assert(
        pair.every((x) => typeof x === 'string' && x.trim()),
        String(q.id),
      )
    }
    for (const i of [0, 1]) assert.equal(new Set(q.options.map((x) => x[i])).size, 4)
  }
  assert.equal(alternates().length, 6)
})
test('deals keep clue and reward slots, avoid duplicate verses and admit every Hans question', (t) => {
  let seed = 11
  t.mock.method(Math, 'random', () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const seen = new Set()
  for (let n = 0; n < 128; n++) {
    const { side, bible, mix } = roundDeck([])
    assert.deepEqual([side.length, bible.length, mix.length], [5, 4, 10])
    assert.equal(bible[0].clues.length, 6)
    assert(bible.at(-1).ref && mix[4].ref)
    assert.equal(mix.filter((q) => q.ref).length, 4)
    assert(mix[6].ref && !mix[6].hideReference)
    const all = [...side, ...bible, ...mix].filter((q) => q.ref)
    assert.equal(new Set(all.map((q) => q.ref)).size, all.length)
    for (const q of all) if (q.id) seen.add(q.id)
  }
  assert.equal(seen.size, 60)
})
test('references and answers stay hidden before reveal on book questions', () => {
  const g = room()
  start(g, 'bible')
  const t = g.teams[0],
    id = t.ids[0]
  t.cards = ['ref']
  Object.assign(g.r, drawHans(hans.find((row) => row.id === 31)))
  assert(!screen(g, id).allowed.includes('ref'))
  assert(!answer(g, id, 'ref', 'use'))
  for (const s of [screen(g, id), screen(g)])
    for (const key of ['ref', 'key', 'why', 'verse']) assert(!(key in s))
  close(g)
  assert.equal(screen(g, id).ref, g.r.citation)
  assert.deepEqual(screen(g).why, g.r.why)
})
test('a Scripture reference must not spell out the answer in either language', () => {
  const revealedByTitle = hans.filter(
    ({ citation, options: [[zh, en]] }) =>
      citation.split(' ')[0].includes(zh) || citation.includes('· ' + en + ' '),
  )
  assert.deepEqual(
    revealedByTitle.filter((q) => !q.hideReference).map((q) => q.id),
    [],
  )
  for (const q of revealedByTitle) {
    const g = room(2)
    g.plan = g.plan.filter((r) => r.kind !== 'relay')
    start(g, 'mix')
    Object.assign(g.r, drawHans(q))
    const team = g.teams[0]
    const id = team.ids.find((pid) => eligible(g, g.players[pid]))
    team.cards = ['ref']
    assert(!screen(g, id).allowed.includes('ref'))
    assert(!answer(g, id, 'ref', 'use'))
    for (const pid of team.ids) assert.equal(screen(g, pid).ref, undefined)
    assert.deepEqual(team.cards, ['ref'])
    close(g)
    for (const pid of team.ids) assert.equal(screen(g, pid).ref, q.citation)
  }
})
test('only unstarted chapters shorten, pairs stay together and scaled points add to the same cap', () => {
  const g = room()
  g.plan = g.plan.filter((r) => r.kind !== 'relay')
  const awarded = []
  while (g.r.kind !== 'standings') {
    const kind = g.r.kind
    assert.notEqual(kind, 'offer')
    if (g.phase === 'play') {
      assert(!trimRound(g))
      if (kind === 'cube') assert(answer(g, 0, g.r.key))
      close(g)
      if (kind === 'cube') awarded.push(screen(g, 0).awarded)
    }
    while (trimTarget(g)) assert(trimRound(g))
    assert(advance(g, sizes(g.players.length)[0]))
  }
  assert.deepEqual(awarded, [33, 34, 33])
  assert.equal(g.players[0].personal, 100)
  for (const k of ['cube', 'side', 'watch', 'memory', 'first', 'port', 'bible', 'art', 'mix', 'offer']) {
    const rounds = g.plan.filter((q) => q.kind === k)
    assert.equal(rounds.length, k === 'mix' ? 7 : 3, k)
    if (k === 'bible') assert(rounds[0].clues)
    if (k === 'mix') assert.equal(rounds.filter((q) => q.ref).length, 4)
    if (k === 'port') assert.deepEqual(rounds.map((q) => q.double), [false, false, true])
    if (k === 'offer') for (const q of rounds) assert(g.plan[g.plan.indexOf(q) - 1].ref)
  }
})
test('imported questions survive trimming and started sets cannot change size', () => {
  const g = room()
  start(g, 'cube')
  close(g)
  assert(!trimRound(g))
  for (let i = 0; i < 3; i++) {
    advance(g)
    close(g)
  }
  const side = g.plan.filter((r) => r.kind === 'side')
  side.slice(1).forEach((q) => (q.source = ['自備', 'Private']))
  assert(trimRound(g))
  assert(!trimRound(g))
  assert.equal(g.plan.filter((q) => q.source).length, 4)
})
test('fifth crew member gets the first painting after four Scripture speakers', () => {
  const g = room(10)
  start(g, 'art')
  for (const t of g.teams) assert(eligible(g, g.players[t.ids[4]]))
})
test('stakes respect tied ranks and symmetric rounding, missions settle after staking', () => {
  for (const amount of [0, 1, 2, 3, 7, 104, 270]) {
    for (const change of [0.25, 0.5])
      assert.equal(riskDelta(amount, 1 - change) + riskDelta(amount, 1 + change), 0)
  }
  assert.equal(riskDelta(104, 1.5), 52)
  const g = room()
  g.plan = g.plan.filter((q) => q.kind !== 'relay')
  start(g, 'mission')
  assert(answer(g, 0, 'risk'))
  assert(answer(g, 1, 'risk'))
  start(g, 'first')
  for (const port of [0, 4]) {
    assert(answer(g, 0, port))
    assert(answer(g, 1, 3))
    close(g)
    advance(g)
    close(g)
    advance(g)
  }
  start(g, 'standings')
  g.players.forEach((p, i) => (p.base = [520, 480, 400, 300, 300, 230, 160, 0][i]))
  advance(g)
  assert.deepEqual(screen(g, 4).stakes, [0, 10, 20])
  assert.deepEqual(screen(g, 5).stakes, [0, 10, 20, 30])
  assert.deepEqual(screen(g, 7).stakes, [0])
  assert(!answer(g, 4, 30))
  assert(!answer(g, 4, 50))
  assert(!answer(g, 7, 20))
  assert(answer(g, 5, 30))
  assert(answer(g, 0, 20))
  close(g)
  advance(g)
  assert.equal(g.players[0].bonus, 60)
  assert.equal(g.players[1].bonus, 0)
  assert.equal(g.players[0].score, 580 + g.players[0].delta)
})
test('the last painting cannot be solved by eliminating the previous paintings', () => {
  const gallery = paintings()
  const correct = gallery.map((q) => q.options[q.key][0])
  for (const q of gallery) {
    assert.equal(q.options.length, 4)
    assert.equal(q.options.filter(([zh]) => correct.includes(zh)).length, 1)
  }
})

test('Observer may miss one valid round per set, and v0.5.0 rooms still need only half', () => {
  for (const [version, n, correct, expected] of [
    [4, 4, 2, 0],
    [4, 4, 3, 60],
    [4, 3, 1, 0],
    [4, 3, 2, 60],
    [4, 2, 1, 60],
    [4, 2, 0, 0],
    [4, 1, 1, 60],
    [4, 1, 0, 0],
    [3, 4, 1, 0],
    [3, 4, 2, 60],
    [3, 3, 1, 0],
    [3, 1, 1, 60],
    [3, 1, 0, 0],
  ]) {
    const g = room(2)
    g.scoringVersion = version
    g.plan = g.plan.filter((q) => q.kind !== 'relay')
    start(g, 'mission')
    assert(answer(g, 0, 'observe'))
    close(g)
    if (n < 4) assert(trimRound(g))
    advance(g)
    const counts = { cube: 0, memory: 0 }
    while (g.r.kind !== 'reveal') {
      if (g.phase === 'play') {
        if (g.r.kind in counts) {
          const index = counts[g.r.kind]++
          if (index < (g.r.kind === 'cube' ? n : correct)) assert(answer(g, 0, g.r.key))
          assert(seal(g))
          assert(reveal(g, index >= n))
        } else close(g)
      }
      assert(advance(g, 1))
    }
    assert.equal(g.players[0].bonus, expected, 'version ' + version + ' rounds ' + n + ' correct ' + correct)
  }
})

test('no shortening after the first grid or harbor vote has started', () => {
  for (const kind of ['watch', 'first']) {
    const g = room(2)
    start(g, kind)
    close(g)
    const plan = g.plan.slice()
    assert.equal(trimTarget(g), null, kind)
    assert(!trimRound(g))
    assert.deepEqual(g.plan, plan)
  }
})

const captainOf = (g, t) => t.ids.find((id) => eligible(g, g.players[id]))
const next = (g) => {
  close(g)
  assert(advance(g))
}
test('harbor pays 20 to 4, doubles the last round and tops out at exactly 100', () => {
  for (const [port, total] of [
    [0, 100],
    [3, 40],
    [4, 20],
  ]) {
    const g = room()
    start(g, 'first')
    const seen = []
    while (g.r.kind === 'first') {
      answer(g, 0, port)
      next(g)
      assert.equal(g.r.seconds, 25)
      close(g)
      seen.push(screen(g, 0).awarded)
      advance(g)
    }
    assert.equal(seen[3], seen[0] * 2)
    assert.equal(g.players[0].personal, total)
  }
})
test('Explorer needs a real A or B score, a doubled D or E does not count', () => {
  for (const [last, bonus] of [
    [3, 0],
    [4, 0],
    [1, 60],
  ]) {
    const g = room()
    g.plan = g.plan.filter((r) => r.kind !== 'relay')
    start(g, 'mission')
    assert(answer(g, 0, 'risk'))
    start(g, 'first')
    for (let i = 0; i < 4; i++) {
      answer(g, 0, i < 3 ? 4 : last)
      next(g)
      next(g)
    }
    start(g, 'reveal')
    assert.equal(g.players[0].bonus, bonus)
  }
})
test('mosaic shows options at once and the submission alone fixes the value', () => {
  const g = room()
  start(g, 'art')
  const [a, b] = g.teams
  assert.equal(screen(g, a.ids[0]).options.length, 4)
  assert.equal(screen(g).pts, undefined)
  assert.equal(receive(g, a.ids[0], { type: 'lock', value: null, seq: g.seq, uid: 'no' }), 'INVALID')
  g.deadline -= 4000
  assert(answer(g, a.ids[0], g.r.key))
  assert.equal(screen(g, a.ids[0]).pts, 80)
  g.deadline -= 12000
  assert(answer(g, b.ids[0], g.r.key))
  close(g)
  assert.deepEqual(g.gains, [80, 30])
})
test('second try in the mosaic is worth the value at the second submission', () => {
  const g = room()
  start(g, 'art')
  const t = g.teams[0],
    id = t.ids[0]
  t.cards = ['retry']
  assert(answer(g, id, 'retry', 'use'))
  assert(answer(g, id, (g.r.key + 1) % 4))
  assert(!screen(g, id).done)
  g.deadline -= 6000
  assert(answer(g, id, g.r.key))
  close(g)
  assert.equal(g.gains[0], 70)
})
test('a missed card question hands out one random card, a voided one none', () => {
  const g = room()
  g.plan = g.plan.filter((r) => r.kind !== 'relay')
  let draws = 0
  while (g.r.kind !== 'standings') {
    assert.notEqual(g.r.kind, 'offer')
    if (g.phase === 'play') {
      close(g)
      if (g.plan[g.pos + 1].kind === 'offer') {
        draws++
        for (const t of g.teams) {
          assert.equal(t.cards.length, draws)
          assert.equal(new Set(t.cards).size, draws)
          assert.equal(screen(g, t.ids[0]).gift, t.cards.at(-1))
          for (const old of ['cut', 'ref', 'redraw']) assert(!t.cards.includes(old))
        }
      }
    }
    assert(advance(g, sizes(g.players.length)[0]))
  }
  assert.equal(draws, 3)
  const h = room()
  start(h, 'bible')
  for (let i = 0; i < 3; i++) next(h)
  seal(h)
  assert(reveal(h, true))
  assert.doesNotMatch(board(screen(h)), /undefined/)
  assert.deepEqual(
    h.teams.map((t) => t.cards),
    [[], []],
  )
})
test('double is declared before the question, once, by the next representative only', () => {
  for (const [version, outcome, gain, score] of [
    [4, 'right', 40, 60],
    [4, 'wrong', -20, 0],
    [4, 'silent', -20, 0],
    [3, 'right', 40, 60],
    [3, 'wrong', -10, 10],
    [3, 'silent', -10, 10],
  ]) {
    const g = room()
    g.scoringVersion = version
    g.plan = g.plan.filter((r) => r.kind !== 'relay')
    start(g, 'mix')
    const [t, other] = g.teams
    other.cards = []
    t.cards = ['double']
    assert(!screen(g, captainOf(g, t)).allowed.includes('double'))
    assert(!answer(g, captainOf(g, t), 'double', 'use'))
    assert(answer(g, captainOf(g, t), g.r.key))
    close(g)
    const able = g.players.filter((p) => screen(g, p.id).arm)
    assert.equal(able.length, 1)
    assert(!answer(g, other.ids[0], 'double', 'use'))
    assert.deepEqual([screen(g).arming, screen(g).doubled], [[t.id], []])
    assert.match(board(screen(g)), /隊可宣告加倍/)
    assert.match(mobile(screen(g, able[0].id), false, { selection: [] }), version === 3 ? /扣 10 分/ : /扣 20 分/)
    assert(answer(g, able[0].id, 'double', 'use'))
    assert.deepEqual([screen(g).arming, screen(g).doubled], [[], [t.id]])
    assert.match(board(screen(g)), /隊加倍！/)
    assert.equal(screen(g, other.ids[0]).doubled, undefined)
    assert(!answer(g, able[0].id, 'double', 'use'))
    assert.deepEqual(t.cards, [])
    assert(t.ids.every((id) => screen(g, id).armed))
    assert(!screen(g, other.ids[0]).armed)
    advance(g)
    assert.equal(captainOf(g, t), able[0].id)
    assert.equal(screen(g, able[0].id).used, 'double')
    assert.match(board(screen(g)), /隊加倍！/)
    assert.match(mobile(screen(g, able[0].id), false, { selection: [] }), version === 3 ? /扣 10 分/ : /扣 20 分/)
    if (outcome !== 'silent') assert(answer(g, able[0].id, (g.r.key + (outcome === 'wrong')) % 4))
    close(g)
    assert.equal(g.gains[t.id], gain)
    assert.equal(g.gains[other.id], 0)
    assert.equal(t.score, score)
    advance(g)
    assert(!screen(g, captainOf(g, t)).used)
    assert.deepEqual(screen(g).doubled, [])
  }
})
test('a doubled miss never pushes a chapter below zero and a void returns the card', () => {
  const g = room()
  g.plan = g.plan.filter((r) => r.kind !== 'relay')
  start(g, 'mix')
  const t = g.teams[0]
  g.teams[1].cards = []
  t.cards = ['double']
  close(g)
  assert(answer(g, g.players.find((p) => screen(g, p.id).arm).id, 'double', 'use'))
  advance(g)
  seal(g)
  assert(reveal(g, true))
  assert.deepEqual(t.cards, ['double'])
  advance(g)
  close(g)
  assert(answer(g, g.players.find((p) => screen(g, p.id).arm).id, 'double', 'use'))
  advance(g)
  close(g)
  assert.equal(t.score, 0)
  assert.match(mobile(screen(g, t.ids[0]), false, { selection: [] }), /原始分 -20/)
})
test('insurance pays half for a wrong answer, not for silence, and does not count as correct', () => {
  for (const [kind, half] of [
    ['bible', 12],
    ['mix', 10],
    ['art', 50],
  ]) {
    const g = room()
    g.plan = g.plan.filter((r) => r.kind !== 'relay')
    start(g, kind)
    for (const t of g.teams) t.cards = ['insure']
    const [a, b] = g.teams.map((t) => captainOf(g, t))
    assert(answer(g, a, 'insure', 'use'))
    assert(answer(g, b, 'insure', 'use'))
    assert(answer(g, a, (g.r.key + 1) % 4))
    close(g)
    assert.deepEqual(g.gains, [half, 0])
    assert.equal(g.teams[0].canDraw, false)
    assert.equal(screen(g, a).correct, false)
  }
})
test('peek shows anonymous counts to its own team only, and only while the question runs', () => {
  const g = room()
  start(g, 'bible')
  const [a, b] = g.teams
  a.cards = ['peek']
  assert(answer(g, captainOf(g, a), 'peek', 'use'))
  assert.deepEqual(screen(g, a.ids[1]).peek, [0, 0, 0, 0])
  assert(answer(g, captainOf(g, b), 2))
  assert.deepEqual(screen(g, a.ids[1]).peek, [0, 0, 1, 0])
  for (const id of [null, ...b.ids]) assert.equal(screen(g, id).peek, undefined)
  assert.match(mobile(screen(g, a.ids[1]), false, { selection: [] }), /他隊已選.*C 1/)
  seal(g)
  assert.equal(screen(g, a.ids[1]).peek, undefined)
})
test('peek is never offered when there is no other team', () => {
  const g = room(4)
  start(g, 'bible')
  for (let i = 0; i < 3; i++) next(g)
  for (let i = 0; i < 40; i++) {
    g.teams[0].cards = []
    g.phase = 'sealed'
    reveal(g)
    assert.notEqual(g.teams[0].gift, 'peek')
  }
})

test('題目作廢或最後一輪傳畫略過，下一題代表仍可在看題前宣告加倍', () => {
  for (const skip of [false, true]) {
    const g = room()
    g.plan = g.plan.filter((r) => r.kind !== 'relay' || (skip && r.batch === 1))
    start(g, skip ? 'paint' : 'mix')
    const [a, b] = g.teams
    a.cards = ['double']
    b.cards = []
    if (skip) {
      assert(seal(g) && retryPaint(g, true))
      assert.equal(g.r.kind, 'guess')
    } else assert(seal(g) && reveal(g, true))
    assert.deepEqual(screen(g).arming, [a.id])
    const id = a.queue[0]
    const phone = (i, lang) => mobile(screen(g, i), lang, { selection: [] })
    for (const lang of [true, false]) {
      assert.match(phone(id, lang), /data-use="double"/)
      assert.doesNotMatch(phone(a.queue[1], lang), /data-use="double"/)
    }
    assert(answer(g, id, 'double', 'use'))
    assert.match(phone(id, false), /已宣告/)
    assert.doesNotMatch(phone(id, false), /data-use="double"/)
    assert(advance(g))
    assert.equal(g.r.kind, 'mix')
    assert.equal(screen(g, id).used, 'double')
  }
})

test('結算只顯示一次新卡，保留手上的其他卡', () => {
  const s = { kind: 'bible', phase: 'result', unlock: true, gift: 'half',
    mine: { name: 'A', score: 0, cards: ['clue', 'half'] } }
  for (const en of [false, true]) {
    const html = mobile(s, en, {})
    for (const key of s.mine.cards) assert.equal(html.split(cards[key][+en]).length, 2)
  }
})

test('換區結算說明超額原因，剛好滿席與不限額都不誤報', () => {
  const s = { kind: 'port', phase: 'result', value: 0, gain: 0, counts: [2], limits: [1],
    mine: { name: 'A', score: 0 } }
  assert.match(mobile(s, false, {}), /2 人.*1 席.*超額/)
  assert.match(mobile(s, true, {}), /2 players.*1 seat.*over/i)
  for (const limit of [2, null]) assert.doesNotMatch(mobile({ ...s, limits: [limit] }, false, {}), /超額/)
})
