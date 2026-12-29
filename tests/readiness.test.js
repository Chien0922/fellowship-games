import test from 'node:test'
import assert from 'node:assert/strict'
import * as engine from '../src/engine.js'
import { encodeRoom, decodeRoom } from '../src/room.js'
import { sizes } from '../src/draft.js'

const { create, advance, seal, reveal, screen, pause, receive, changeSender, remainingSeconds } = engine
function start(n, kind = 'rank') {
  const players = Array.from({ length: n }, (_, i) => ({ online: true, name: 'P' + i, gender: i % 2 ? 'm' : 'f' }))
  const g = create(players, [], () => 0)
  if (kind !== 'rank') g.plan = g.plan.filter((r) => r.kind !== 'relay')
  while (g.r.kind !== kind) {
    if (g.phase === 'play') assert(seal(g) && reveal(g))
    assert(advance(g, sizes(n)[0]))
  }
  return g
}
function restore(game) {
  const players = game.players
  const raw = encodeRoom({
    game,
    players,
    seats: new Map(players.map((p) => [p, 'seat-' + p.id])),
    code: 'ABC234',
    token: 'test',
    revision: 1,
    extra: [],
  })
  return decodeRoom(raw, () => 0).game
}
function send(g, id, value, type = 'submit') {
  return receive(g, id, { type, seq: g.seq, uid: 'msg-' + g.receipts.size, value })
}

test('主持人復原後仍按已收投入結算，未送和零分者為零，揭榜復原不重抽', () => {
  let g = start(4, 'standings')
  g.players.forEach((p, i) => (p.base = p.score = i === 3 ? 0 : 200))
  assert(advance(g))
  assert.equal(send(g, 0, 20), null)
  assert.equal(send(g, 3, 20), 'INVALID')
  g = restore(g)
  g.players[1].online = true
  assert(pause(g) && seal(g) && reveal(g))
  assert.deepEqual(g.players.map((p) => p.bet), [20, 0, 0, 0])
  assert(advance(g))
  assert.equal(g.players[0].amount, 40)
  const result = g.players.map(({ amount, mult, score }) => [amount, mult, score])
  g = restore(g)
  assert(pause(g) && seal(g) && reveal(g) && advance(g))
  assert.deepEqual(g.players.map(({ amount, mult, score }) => [amount, mult, score]), result)
})

test('手動換人後，原代表回座及主持人重整都不能改派，下一題繼續輪替', () => {
  for (const kind of ['bible', 'art', 'mix']) {
    let g = start(8, kind)
    const [first, backup, chosen] = g.teams[0].queue
    g.players[first].online = false
    assert(screen(g, backup).can)
    assert(changeSender(g, 0))
    assert(screen(g, chosen).can)
    g = restore(g)
    for (const p of g.players) p.online = true
    assert(pause(g))
    assert.equal(send(g, first, g.r.key), 'FORBIDDEN')
    assert.equal(send(g, chosen, g.r.key), null)
    assert(!changeSender(g, 0))
    assert(seal(g) && reveal(g) && advance(g))
    assert(screen(g, first).can)
  }
})

test('名畫全清前可看清一階，滿 14 秒即使手機仍送出也不扣卡', () => {
  for (const version of [2, 4]) {
    const g = start(8, 'art')
    g.scoringVersion = version
    if (version === 2) g.duration = g.deadline = 24000
    const [a, b] = g.teams
    for (const t of g.teams) t.cards = ['focus']
    g.clock = () => 13999
    assert(screen(g, b.queue[0]).allowed.includes('focus'))
    assert.equal(send(g, a.queue[0], 'focus', 'use'), null)
    assert.deepEqual(a.cards, [])
    g.clock = () => 14000
    assert(!screen(g, b.queue[0]).allowed.includes('focus'))
    assert.equal(send(g, b.queue[0], 'focus', 'use'), 'FORBIDDEN')
    assert.deepEqual(b.cards, ['focus'])
    if (version === 2) assert.equal(send(g, b.queue[0], null, 'lock'), null)
    assert.equal(send(g, b.queue[0], g.r.key), null)
    assert.equal(screen(g, b.queue[0]).pts, 30)
  }
})

test('加倍題作廢後退卡且清掉效果，舊存檔不重退，可再宣告', () => {
  let g = start(8, 'mix')
  g.teams[0].cards = ['double']
  g.teams[1].cards = []
  assert(seal(g) && reveal(g))
  assert.equal(send(g, g.teams[0].queue[0], 'double', 'use'), null)
  assert(advance(g) && seal(g) && reveal(g, true))
  assert.deepEqual(screen(g).doubled, [])
  assert.equal(screen(g, g.teams[0].queue[0]).used, undefined)
  // Older snapshots retained the effect even after the card was refunded.
  g.used.set(0, 'double')
  g = restore(g)
  for (const p of g.players) p.online = true
  const t = g.teams[0]
  assert.deepEqual(t.cards, ['double'])
  assert.deepEqual(screen(g).doubled, [])
  assert.deepEqual(screen(g).arming, [0])
  assert.equal(send(g, t.queue[0], 'double', 'use'), null)
  assert.deepEqual(screen(g).doubled, [0])
  assert(advance(g))
  assert.equal(screen(g, t.queue[0]).used, 'double')
  assert.deepEqual(t.cards, [])
})

test('個人榜估時按合法隊數、離線排除和小場實際棒數計算', () => {
  for (let n = 2; n <= 40; n++) {
    const g = start(n)
    // 557 seconds of timed rounds and scenes, plus two relays and the draft.
    const relay = 45 + 20 + 41 * (Math.min(n, 4) - 2)
    for (const k of sizes(n))
      assert.equal(remainingSeconds(g, k), 557 + 2 * relay + (k === 1 ? 0 : 8 * (n - k)))
    assert.equal(remainingSeconds(g, 99), remainingSeconds(g, sizes(n)[0]))
    assert.equal(screen(g).remaining, remainingSeconds(g))
    if (n === 30) assert.equal(screen(g).remaining, 1043)
    if (n === 40) assert.equal(screen(g).remaining, 1107)
  }
  const g = start(8)
  g.players[0].online = false
  assert.equal(remainingSeconds(g, 2, false), 899)
  assert.equal(remainingSeconds(g, 2, true), 851)
  assert(!g.players[0].left)
  assert(advance(g, 1, true))
  assert.equal(remainingSeconds(g), 851)
})

test('選秀只算尚未用掉的秒數和未開始的手數，收題、暫停、復原與分隊後不重算', () => {
  let g = start(30)
  assert.equal(screen(g).remaining, 1043)
  assert(advance(g, 6))
  for (let hands = 24; hands; hands--) {
    assert.equal(g.r.kind, 'draft')
    assert.equal(remainingSeconds(g), 851 + hands * 8)
    g.deadline -= 3000
    if (hands === 24) {
      g = restore(g)
      for (const p of g.players) p.online = true
      assert.equal(remainingSeconds(g), 1040)
      assert(pause(g))
    }
    assert.equal(remainingSeconds(g), 851 + hands * 8 - 3)
    assert(seal(g))
    assert.equal(remainingSeconds(g), 851 + (hands - 1) * 8)
    assert(reveal(g))
    assert.equal(remainingSeconds(g), 851 + (hands - 1) * 8)
    assert(advance(g))
  }
  assert.equal(g.r.kind, 'teams')
  assert.equal(remainingSeconds(g), 851)
  assert(advance(g) && seal(g) && reveal(g))
  assert.equal(remainingSeconds(g), 842)
  for (let i = 0; i < 4; i++) assert(advance(g) && seal(g) && reveal(g))
  assert.equal(remainingSeconds(g), 722)
})
