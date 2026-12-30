import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  create,
  advance,
  time,
  seal,
  reveal,
  pause,
  screen,
  submit,
  replayIntro,
  trimTarget,
} from '../src/engine.js'
import { encodeRoom, decodeRoom } from '../src/room.js'
import { lengths, scenes, winners } from '../src/story.js'

const room = () =>
  create(
    Array.from({ length: 8 }, (_, i) => ({ name: 'N' + i, gender: i % 2 ? 'm' : 'f', online: true })),
    [],
    () => 0,
  )

test('cinematics share the clock but cannot accept player commands or change the next scoring chapter', () => {
  const g = room()
  assert.equal(time(g), 25000)
  assert.deepEqual(
    g.plan.filter((r) => r.scene).map((r) => r.scene),
    Object.keys(scenes),
  )
  for (const { scene, seconds } of g.plan.filter((r) => r.scene)) {
    assert.equal(lengths[scene], seconds)
    const lines = scenes[scene].lines
    assert(
      lines.every(([at, zh, en], i) => at < seconds && (i === 0 || at > lines[i - 1][0]) && !!zh === !!en),
    )
  }
  assert(seal(g) && reveal(g) && replayIntro(g))
  assert(seal(g) && reveal(g) && advance(g))
  assert.equal(g.r.kind, 'mission')
  assert(seal(g) && reveal(g))
  assert.equal(trimTarget(g).kind, 'cube')
  assert(advance(g))
  assert.equal(screen(g, 0).scene, 'solo')
  assert.equal(screen(g, 0).kind, 'intro', 'cached phones must recognize the waiting screen')
  assert.equal(screen(g).kind, 'scene')
  assert(!screen(g, 0).can)
  assert(!submit(g, 0, { type: 'submit', seq: g.seq, uid: 'early', value: 1 }))
  assert(seal(g) && reveal(g) && advance(g))
  assert.equal(g.r.kind, 'cube')
  assert.equal(time(g), 20000)
})

test('podium is host-only, survives a paused snapshot and settles each stake once', (t) => {
  let g = room()
  g.plan = g.plan.filter((r) => r.kind !== 'relay')
  while (g.r.kind !== 'stake') {
    if (g.phase === 'play') assert(seal(g) && reveal(g))
    assert(advance(g, 2))
  }
  for (const p of g.players) {
    p.base = p.score = 200 - 10 * p.id
    g.answers.set(p.id, 20)
  }
  t.mock.method(Math, 'random', () => 0.99)
  assert(seal(g) && reveal(g) && advance(g))
  assert.equal(g.r.scene, 'podium')
  const podium = screen(g).podium
  assert.deepEqual(
    podium.map((x) => x.rank),
    [3, 2, 1],
  )
  assert.equal(podium.at(-1).score, 220)
  for (const p of g.players) {
    const view = screen(g, p.id)
    assert.equal(view.mine.score, p.base)
    for (const key of ['players', 'teams', 'podium', 'final']) assert(!Object.hasOwn(view, key))
  }
  g.clock = () => 8123
  assert(pause(g))
  const seats = new Map(g.players.map((p) => [p, 't' + p.id]))
  const raw = encodeRoom({
    game: g,
    players: g.players,
    seats,
    code: 'ABC234',
    token: 'example',
    extra: [],
    revision: 1,
  })
  g = decodeRoom(raw, () => 0).game
  assert.equal(time(g), 25000 - 8123)
  assert.deepEqual(screen(g).podium, podium)
  Math.random.mock.mockImplementation(() => 0)
  assert(pause(g) && seal(g) && reveal(g) && advance(g))
  assert.equal(g.r.kind, 'reveal')
  assert.equal(screen(g, 0).mine.score, 220)
  assert.equal(screen(g, 0).players[0].score, 220)
  assert(!replayIntro(g))
})

test('no phantom places with two players, shared gold or 40 tied winners', () => {
  const player = (rank, name) => ({ rank, name, score: 100 - rank })
  assert.deepEqual(
    winners([player(1, 'a'), player(2, 'b')]).map((w) => w.rank),
    [2, 1],
  )
  const shared = winners([player(1, 'a'), player(1, 'b'), player(3, 'c')])
  assert.deepEqual(
    shared.map((row) => row.rank),
    [3, 1],
  )
  assert.deepEqual(shared[1].names, ['a', 'b'])
  const all = winners(Array.from({ length: 40 }, (_, i) => player(1, 'p' + i)))
  assert.equal(all.length, 1)
  assert.equal(all[0].names.length, 40)
})
