import test from 'node:test'
import assert from 'node:assert/strict'
import { create, advance, seal, reveal, screen, receive, pause, time, eligible } from '../src/engine.js'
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
