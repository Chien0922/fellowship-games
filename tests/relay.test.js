import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, create, eligible, pause, reveal, screen, seal, submit } from '../src/engine.js'
import { encodeRoom, decodeRoom } from '../src/room.js'
import { sizes } from '../src/draft.js'

function beforeRelay(n) {
  const players = Array.from({ length: n }, (_, i) => ({
    name: 'P' + i,
    gender: i % 2 ? 'f' : 'm',
    online: true,
  }))
  const g = create(players, [], () => 0)
  while (true) {
    if (g.phase === 'play') assert(seal(g) && reveal(g))
    if (g.r.kind === 'art' && g.plan[g.pos + 1].kind === 'offer') return g
    assert(advance(g, sizes(n)[0]))
  }
}

function playLeg(g) {
  const drawing = g.r.kind === 'paint'
  if (drawing && g.r.leg) g.deadline -= 10000
  for (const p of g.players.filter((p) => eligible(g, p))) {
    const t = g.teams[p.team]
    const value = drawing ? [[[1, 2], [3, 4]]] : t.options.indexOf(t.word)
    assert(submit(g, p.id, { type: 'submit', seq: g.seq, uid: String(g.seq), value }))
  }
  assert(seal(g) && reveal(g))
  if (drawing) assert(advance(g))
}

function completeRelay(g) {
  while (g.r.kind === 'paint') playLeg(g)
  assert.equal(g.r.kind, 'guess')
  playLeg(g)
  assert.deepEqual(g.gains, g.teams.map(() => 50))
}

test('一隊只剩兩人時，另一隊四人分兩輪都能玩，兩人隊交換畫與猜', () => {
  const g = beforeRelay(8)
  const [a, b] = g.teams
  for (const id of b.ids.slice(2)) g.players[id].online = false
  assert(advance(g))
  assert.deepEqual(a.line, a.ids.slice(0, 2))
  completeRelay(g)
  assert(advance(g))
  assert.deepEqual(a.line, a.ids.slice(2))
  assert.deepEqual(b.line, b.ids.slice(0, 2).reverse())
  completeRelay(g)
  assert.deepEqual(g.teams.map((t) => t.score), [100, 100])
})

test('第二輪開棒後有人離線，候補也優先找還沒玩過的隊員', () => {
  const g = beforeRelay(10)
  const [a, b] = g.teams
  for (const id of b.ids.slice(2)) g.players[id].online = false
  assert(advance(g))
  completeRelay(g)
  assert(advance(g))
  g.players[a.line[0]].online = false
  assert(screen(g, a.ids[4]).can)
  assert(!screen(g, a.ids[0]).can)
  completeRelay(g)
})

test('二至七人小場第二輪優先補齊未玩過的人，再輪換首棒、中棒和末棒', () => {
  for (let n = 2; n <= 7; n++) {
    const g = beforeRelay(n)
    assert(advance(g))
    const t = g.teams[0]
    const first = t.line.slice()
    completeRelay(g)
    assert(advance(g))
    assert.equal(new Set([...first, ...t.line]).size, n)
    assert.equal(new Set(t.line).size, Math.min(4, n))
    assert.notEqual(t.line[0], first[0])
    assert.notEqual(t.line.at(-1), first.at(-1))
    for (const id of t.line.slice(1, -1)) assert(!first.slice(1, -1).includes(id))
  }
})

test('首棒和末棒由候補送件，主持人復原後優先安排回座的原棒次', () => {
  for (const leg of [0, 3]) {
    let g = beforeRelay(10)
    assert(advance(g))
    const t = g.teams[0]
    const absent = t.line[leg]
    const reserve = t.ids[4]
    while (g.r.leg !== leg) playLeg(g)
    g.players[absent].online = false
    assert(screen(g, reserve).can)
    playLeg(g)
    const { players } = g
    const seats = new Map(players.map((p) => [p, 'seat-' + p.id]))
    const raw = encodeRoom({ game: g, players, seats, token: 'test', code: 'ABC234', extra: [], revision: 1 })
    g = decodeRoom(raw, () => 0).game
    for (const p of g.players) p.online = true
    if (g.phase === 'play') {
      assert(pause(g))
      completeRelay(g)
    }
    assert(advance(g))
    assert(g.teams[0].line.includes(absent))
    assert.notEqual(g.teams[0].line[leg], reserve)
    completeRelay(g)
    assert.equal(g.teams[0].score, 100)
  }
})

test('傳畫候補收到題目前就留下回復紀錄，崩潰後不能猜同一題', () => {
  let g = beforeRelay(10)
  assert(advance(g))
  const team = g.teams[0]
  const [first, , , guess] = team.line
  const reserve = team.ids[4]
  const players = g.players
  const seats = new Map(players.map((p) => [p, 'seat-' + p.id]))
  const snapshot = () => encodeRoom({ game: g, players, seats, token: 'test', code: 'ABC234', extra: [], revision: 1 })
  players[first].online = false
  let saved = snapshot()
  let writes = 0
  const save = () => {
    saved = snapshot()
    writes++
  }
  assert.deepEqual(screen(g, reserve, save).prompt, team.word)
  screen(g, reserve, save)
  assert.equal(writes, 1)
  g = decodeRoom(saved, () => 0).game
  for (const p of g.players) p.online = true
  assert(pause(g))
  while (g.r.kind === 'paint') playLeg(g)
  g.players[guess].online = false
  assert(!screen(g, reserve).can)
  assert.equal(screen(g, reserve).options, undefined)
  g.players[guess].online = true
  assert(screen(g, guess).can)
})
