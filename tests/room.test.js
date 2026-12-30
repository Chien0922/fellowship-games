import test from 'node:test'
import assert from 'node:assert/strict'
import { create, advance, seal, reveal, screen, receive, pause, time, eligible } from '../src/engine.js'
import { board, mobile } from '../src/views.js'
import { encodeRoom, decodeRoom } from '../src/room.js'
function save(game) {
  const players = game.players
  return encodeRoom({
    game,
    players,
    seats: new Map(players.map((p) => [p, 'seat-' + p.id])),
    token: 'test',
    code: 'ABC234',
    extra: [],
    revision: 101,
  })
}
function start(n) {
  return create(
    Array.from({ length: n }, (_, i) => ({ online: true, name: 'Test' + i, gender: i % 2 ? 'm' : 'f' })),
    [],
    () => 0,
  )
}
test('主持人同分頁回到各階段，保留隊伍、圖畫、正解、選秀及最後排名', () => {
  let g = start(30)
  const image = [
    [
      [1, 500],
      [500, 0],
    ],
  ]
  const roundTrip = () => {
    const before = JSON.stringify([screen(g), ...g.players.map((p) => screen(g, p.id))])
    const room = decodeRoom(save(g), () => 1000)
    g = room.game
    assert.equal(g.players, room.players)
    assert.equal(g.players.filter((p) => p.online).length, 0)
    for (const p of g.players) p.online = true
    if (g.phase === 'play') {
      assert.notEqual(g.paused, null)
      pause(g)
    }
    assert.equal(JSON.stringify([screen(g), ...g.players.map((p) => screen(g, p.id))]), before)
  }
  let guesses = 0,
    draft = 0
  while (true) {
    roundTrip()
    if (g.phase === 'end') break
    if (g.phase === 'play') {
      if (g.r.kind === 'draft') draft++
      if (g.r.kind === 'paint' || g.r.kind === 'guess') {
        for (const p of g.players)
          if (eligible(g, p)) {
            const t = g.teams[p.team]
            const v = g.r.kind === 'paint' ? image : t.options.indexOf(t.word)
            g.answers.set(p.team, v)
          }
        roundTrip()
      }
      assert(seal(g))
      roundTrip()
      assert(reveal(g))
      if (g.r.kind === 'guess') {
        assert.deepEqual(g.gains, Array(6).fill(50))
        guesses++
      }
      roundTrip()
    }
    assert(advance(g, 6))
  }
  assert.equal(draft, 24)
  assert.equal(guesses, 2)
})
test('倒數停在存檔時間，同一回執不重複收件，取消題保留原題身分', () => {
  let g = start(2)
  assert(seal(g))
  assert(reveal(g))
  assert(advance(g))
  const command = { seq: g.seq, uid: 'example', type: 'submit', value: 'observe' }
  assert.equal(receive(g, 0, command), null)
  g.clock = () => 5000
  g = decodeRoom(save(g), () => 2000).game
  assert.equal(time(g), 25000)
  assert.equal(g.paused, 25000)
  g.players[0].online = true
  assert.equal(receive(g, 0, command), null)
  assert.equal(receive(g, 0, { ...command, value: 'risk' }), 'DUPLICATE')
  assert.equal(g.answers.size, 1)
  pause(g)
  seal(g)
  reveal(g)
  advance(g)
  assert.equal(g.r.scene, 'solo')
  assert(seal(g) && reveal(g) && advance(g))
  assert.equal(g.r.kind, 'cube')
  g = decodeRoom(save(g)).game
  assert.equal(g.r, g.plan[g.pos])
  pause(g)
  seal(g)
  assert(reveal(g, true))
  assert.equal(g.plan[g.pos].void, true)
})
test('40 人十隊的最大合法畫作可還原，無法識別的存檔拒絕載入', () => {
  const g = start(40)
  const img = Array.from({ length: 80 }, () => Array.from({ length: 220 }, () => [500, 499]))
  g.teams = Array.from({ length: 10 }, () => ({ images: [img, img, img] }))
  const raw = save(g)
  assert(raw.length < 2000000)
  assert.deepEqual(decodeRoom(raw).game.teams[9].images[2], img)
  assert.throws(() => decodeRoom('{}'))
})

test('舊局投入後重整仍按原本任務、倍率及取整方式結算', (t) => {
  const old = start(2)
  delete old.scoringVersion
  for (const r of old.plan) delete r.pays
  old.pos = old.plan.findIndex((r) => r.kind === 'standings')
  old.r = old.plan[old.pos]
  old.phase = 'result'
  old.history = ['cube', 'memory'].flatMap((kind) =>
    [25, 0, 0, 0].map((score) => ({ kind, gains: [score, 0] })),
  )
  old.history.push({ kind: 'port', gains: [0, 18] }, { kind: 'port', gains: [0, 3] })
  Object.assign(old.players[0], { mission: 'observe', base: 50, score: 50 })
  Object.assign(old.players[1], { mission: 'risk', base: 21, score: 21 })
  assert(advance(old))
  const phone = screen(old, 0)
  assert.match(mobile(phone, true, { selection: [] }), /50% or 100%/)
  assert.match(mobile(phone, false, { selection: [] }), /±25/)
  assert.match(board(screen(old)), /本局沿用原規則/)
  old.answers.set(0, 50)
  old.answers.set(1, 100)
  assert(seal(old) && reveal(old))
  const g = decodeRoom(save(old), () => 0).game
  t.mock.method(Math, 'random', () => 0.99)
  assert(advance(g))
  assert.equal(g.players[0].score, 135)
  assert.equal(g.players[1].bonus, 0)
  assert.equal(g.players[1].score, 42)
  assert.deepEqual(screen(old, 0).stakes, [0, 20, 50])
  assert.deepEqual(screen(old, 1).stakes, [0, 20, 50, 100])
  const low = decodeRoom(save(old), () => 0).game
  Math.random.mock.mockImplementation(() => 0.3)
  assert(advance(low))
  assert.equal(low.players[0].delta, -12)
})

test('v0.3.0 進行中的房間還原後沿用原港口、名畫鎖分與能力卡，新局保留加倍宣告', () => {
  const old = start(8)
  old.scoringVersion = 2
  old.plan = old.plan.filter((r, i) => !(r.kind === 'offer' && old.plan[i - 1].kind === 'art'))
  for (const r of old.plan) {
    delete r.pays
    delete r.double
    if (r.kind === 'port') r.seconds = 10
    if (r.kind === 'art') r.seconds = 24
  }
  let g = decodeRoom(save(old), () => 0).game
  g.players.forEach((p) => (p.online = true))
  const go = (kind) => {
    while (g.r.kind !== kind) {
      if (g.phase === 'play') {
        g.paused = null
        seal(g)
        reveal(g)
      }
      assert(advance(g, 2))
    }
  }
  const send = (id, type, value) => receive(g, id, { type, value, seq: g.seq, uid: type + g.seq + id })
  go('first')
  assert.equal(send(0, 'submit', 1), null)
  go('port')
  assert.match(board(screen(g)), /18 分/)
  seal(g)
  reveal(g)
  assert.equal(g.gains[0], 18)
  go('art')
  const id = g.teams[0].ids.find((i) => screen(g, i).can)
  assert.equal(screen(g, id).options, undefined)
  assert.match(mobile(screen(g, id), false, { selection: [] }), /id="freeze"/)
  assert.equal(send(id, 'submit', g.r.key), 'INVALID')
  assert.equal(send(id, 'lock', null), null)
  assert.equal(screen(g, id).options.length, 4)
  assert.deepEqual(g.teams.map((t) => t.cards), [[], []])

  g = start(8)
  g.plan = g.plan.filter((r) => r.kind !== 'relay')
  go('mix')
  const t = g.teams[0]
  t.cards = ['double']
  seal(g)
  reveal(g)
  const next = t.ids.find((i) => screen(g, i).arm)
  assert.equal(send(next, 'use', 'double'), null)
  g = decodeRoom(save(g), () => 0).game
  g.players.forEach((p) => (p.online = true))
  assert(screen(g, next).armed)
  assert(advance(g))
  assert.equal(screen(g, next).used, 'double')
})

test('舊片頭恢復保留已播時間，超過新版長度時停在片尾', () => {
  for (const elapsed of [0, 12000, 31000]) {
    const g = start(8)
    g.r.seconds = 35
    g.duration = 35000
    g.paused = 35000 - elapsed
    const restored = decodeRoom(save(g), () => 0).game
    assert.equal(restored.plan[restored.pos].seconds, 25)
    assert.equal(screen(restored).duration, 25000)
    assert.equal(time(restored), Math.max(0, 25000 - elapsed))
  }
})
