import test from 'node:test'
import assert from 'node:assert/strict'
import * as engine from '../src/engine.js'
import { drawHans } from '../src/deck.js'
import { hans } from '../src/hans.js'
import { sizes } from '../src/draft.js'
import { encodeRoom, decodeRoom } from '../src/room.js'
import { mobile, board } from '../src/views.js'
import { looks, validLook, lookOf } from '../src/looks.js'
import { award } from '../src/report.js'

const { create, advance, seal, reveal, pause, receive, screen, addLatePlayer } = engine
const person = (i) => ({ name: 'P' + i, gender: i % 2 ? 'm' : 'f', online: true })
const room = (n = 3) => create(Array.from({ length: n }, (_, i) => person(i)), [], () => 0)
const send = (g, id, value) => receive(g, id, { seq: g.seq, type: 'submit', value, uid: 'a' + g.receipts.size })
function step(g, voided = false) {
  if (g.phase === 'play') assert(seal(g))
  // Nobody drew, so the host skips those teams and moves on.
  if (g.phase === 'retry') return assert(engine.retryPaint(g, true))
  if (g.phase === 'sealed') assert(reveal(g, voided))
  assert(advance(g, sizes(g.players.length)[0]))
}
function reach(g, kind) {
  while (g.r.kind !== kind) step(g)
}
function join(g) {
  const id = g.players.length
  assert.equal(addLatePlayer(g, person(id)), null)
  assert.equal(g.players[id].id, id)
  return id
}
function restore(game) {
  const players = game.players
  const raw = encodeRoom({
    game, players, seats: new Map(players.map((p) => [p, 's' + p.id])),
    code: 'ABC234', token: 'test', revision: 1, extra: [],
  })
  const recovered = decodeRoom(raw, () => 0)
  assert.equal(recovered.players, recovered.game.players)
  for (const p of recovered.players) p.online = true
  return recovered.game
}

test('片頭到任務截止都能選，截止後入房不補任務，別人看不到私選', () => {
  const g = room()
  const early = join(g)
  reach(g, 'mission')
  const during = join(g)
  assert.equal(screen(g).total, 5)
  assert.equal(send(g, early, during), null)
  assert.equal(send(g, during, 'risk'), null)
  assert(seal(g))
  const late = join(g)
  assert.equal(send(g, late, 'observe'), 'WRONG_PHASE')
  assert(reveal(g))
  assert.equal(g.players[late].mission, undefined)
  assert.equal(g.players[early].mission, during)
  assert.equal(screen(g, late).mine.mission, undefined)
  assert(!JSON.stringify(screen(g, late)).includes('Explorer'))
  reach(g, 'cube')
  assert(screen(g, late).can)
})

test('途中加入不重設倒數、不多算應收、不許偷答，暫停、重整、揭曉及下一題均正確', () => {
  for (const kind of ['cube', 'side', 'memory', 'port']) {
    let g = room()
    reach(g, kind)
    const expected = screen(g).total
    const deadline = g.deadline
    const id = join(g)
    assert.equal(g.deadline, deadline)
    assert.equal(screen(g).total, expected)
    assert.equal(send(g, id, 0), 'FORBIDDEN')
    assert(pause(g))
    const second = join(g)
    g = restore(g)
    const third = join(g)
    assert(pause(g))
    for (const late of [id, second, third]) {
      const s = screen(g, late)
      assert.equal(s.can, false)
      assert.match(mobile(s, false, {}), /id="late-wait"/)
      assert.match(mobile(s, true, {}), /next round/i)
      assert.equal(send(g, late, 0), 'FORBIDDEN')
    }
    assert(seal(g))
    join(g)
    assert(reveal(g))
    join(g)
    assert(g.players.every((p) => p.score === 0))
    for (const en of [false, true]) {
      const result = mobile(screen(g, id), en, {})
      assert.match(result, /late-wait/)
      assert.doesNotMatch(result, /本題實得|答錯|Points earned|incorrect/i)
    }
    step(g)
    if (kind === 'memory') step(g)
    for (const p of g.players.slice(id)) assert.equal(send(g, p.id, 0), null)
    assert.equal(screen(g).total, g.players.length)
  }
})

test('觀察與答題、初選與改選各自算完整一輪，名額下一輪才重算', () => {
  for (const kind of ['watch', 'first']) {
    const g = room(7)
    reach(g, kind)
    const before = g.limits?.slice()
    const id = join(g)
    assert(!screen(g, id).can)
    if (kind === 'first') assert.equal(send(g, 1, 0), null)
    step(g)
    assert.deepEqual(g.limits, before)
    assert.equal(screen(g).total, kind === 'first' ? 1 : 7)
    assert.equal(send(g, id, 0), 'FORBIDDEN')
    step(g)
    if (kind === 'watch') step(g)
    else assert.notDeepEqual(g.limits, before)
    assert.equal(send(g, id, 0), null)
  }
})

test('個人榜前後可加入至 40 人，分隊後含小場鎖定，回復也不能再加人', () => {
  for (const count of [3, 7, 12, 39]) {
    let g = room(count)
    reach(g, 'rank')
    const id = join(g)
    assert.equal(screen(g).players.length, count + 1)
    assert.equal(screen(g, id).mine.score, 0)
    if (count === 39) assert.equal(addLatePlayer(g, person(40)), 'FULL')
    if (count === 7 || count === 12) assert.equal(advance(g, sizes(count)[0]), false)
    const k = sizes(count + 1)[0]
    assert(advance(g, k))
    assert.equal(addLatePlayer(g, person(50)), 'LOCKED')
    g = restore(g)
    assert.equal(addLatePlayer(g, person(51)), 'LOCKED')
    if (g.phase === 'play') assert(pause(g))
    reach(g, 'teams')
    assert.equal(g.teams.length, k)
    assert(g.teams.some((t) => t.ids.includes(id)))
    const men = g.teams.map((t) => t.ids.filter((i) => g.players[i].gender === 'm').length)
    assert(Math.max(...men) - Math.min(...men) <= 1)
    assert.equal(g.players.length, count + 1)
  }
})

test('滿兩關的低分者優先，答錯算參與，同關重答、作廢和未送件不算另一關', () => {
  let g = room(8)
  reach(g, 'cube')
  for (const i of [0, 1, 2, 3, 4]) assert.equal(send(g, i, 0), null)
  step(g)
  for (const i of [0, 1, 2, 3]) assert.equal(send(g, i, g.r.key), null)
  reach(g, 'side')
  assert.equal(send(g, 4, 0), null)
  step(g, true)
  for (const i of [0, 1, 2]) assert.equal(send(g, i, (g.r.key + 1) % g.r.options.length), null)
  reach(g, 'memory')
  assert.equal(send(g, 0, g.r.key), null)
  reach(g, 'rank')
  g = restore(g)
  join(g)
  assert(advance(g, 2))
  assert.deepEqual(g.teams.map((t) => t.ids[0]).sort(), [1, 2])
})
test('合格人選不足按一關再零關遞補，未改選仍算席位爭奪，離線排除後重算', () => {
  const g = room(9)
  reach(g, 'cube')
  for (const id of [0, 1, 2]) assert.equal(send(g, id, g.r.key), null)
  reach(g, 'first')
  for (const id of [0, 2]) assert.equal(send(g, id, 4), null)
  reach(g, 'rank')
  g.players[2].online = false
  assert(advance(g, 2, true))
  assert.deepEqual(g.teams.map((t) => t.ids[0]), [0, 1])
  assert.equal(screen(g, 2).phase, 'removed')
})

test('v0.7.2 復原從收件紀錄找回答錯與初選，拒件和作廢不列入隊長資格', () => {
  let g = room(8)
  reach(g, 'cube')
  for (const id of [0, 1]) assert.equal(send(g, id, 0), null)
  for (const id of [2, 3]) assert.equal(send(g, id, g.r.key), null)
  reach(g, 'side')
  assert.equal(send(g, 2, 0), null)
  step(g, true)
  assert.equal(send(g, 0, (g.r.key + 1) % g.r.options.length), null)
  assert.equal(send(g, 3, 99), 'INVALID')
  reach(g, 'first')
  for (const id of [1, 4]) assert.equal(send(g, id, 0), null)
  reach(g, 'rank')
  for (const h of g.history) delete h.answered
  g = restore(g)
  const answered = (kind) => g.history.filter((h) => h.kind === kind).flatMap((h) => h.answered)
  assert.deepEqual(answered('side'), [0])
  assert.deepEqual(answered('port'), [1, 4])
  join(g)
  assert(advance(g, 2))
  assert.deepEqual(g.teams.map((t) => t.ids[0]).sort(), [0, 1])
})

test('中途加入保留既有分數，只計下一題，最後一輪顯示等候分隊，排除席不能繞回', () => {
  const g = room()
  g.excluded = ['p30']
  assert.equal(addLatePlayer(g, person(30)), 'REMOVED')
  reach(g, 'cube')
  assert.equal(send(g, 0, g.r.key), null)
  const id = join(g)
  step(g)
  assert.equal(g.players[0].score, 25)
  assert.equal(g.players[id].score, 0)
  assert.equal(send(g, id, g.r.key), null)
  step(g)
  assert.equal(g.players[id].score, 25)
  while (g.r.kind !== 'first' || !g.r.double) step(g)
  const last = join(g)
  step(g)
  assert.match(mobile(screen(g, last), false, {}), /請等候分隊/)
  assert.equal(send(g, last, 0), 'FORBIDDEN')
  reach(g, 'rank')
  assert.equal(screen(g, last).mine.score, 0)
  assert.equal(screen(g, last).waiting, undefined)
})

test('精簡房只有六個計分關卡，舊房復原仍保留原賽程', () => {
  const g = engine.createNight(Array.from({ length: 8 }, (_, i) => person(i)), [], () => 0)
  const kinds = g.plan.map((r) => r.kind)
  assert.deepEqual([...new Set(kinds)], [
    'intro', 'pact', 'scene', 'cube', 'board', 'side', 'first', 'port', 'rank', 'bible', 'offer', 'art', 'relay',
    'standings', 'stake', 'reveal', 'end',
  ])
  assert.deepEqual(g.plan.filter((r) => r.kind === 'side').map((r) => r.seconds), [30, 20, 20, 20, 20])
  assert.equal(kinds.filter((k) => k === 'offer').length, 1)
  assert.equal(kinds[kinds.indexOf('offer') - 1], 'bible')
  assert.equal(kinds[kinds.indexOf('offer') + 1], 'art')
  const old = restore(room())
  assert.equal(old.scoringVersion, 4)
  for (const k of ['mission', 'memory', 'relay', 'mix']) assert(old.plan.some((r) => r.kind === k))
  assert.deepEqual(restore(g).plan.map((r) => r.kind), kinds)
})

test('精簡房各關上限、能力可用、舊任務不加分，終榜復原一致', () => {
  for (const n of [2, 8, 30, 40]) {
    let g = engine.createNight(Array.from({ length: n }, (_, i) => person(i)), [], () => 0)
    const played = [], briefings = []
    for (let i = 0; i < 100 && g.r.kind !== 'end'; i++) {
      const k = g.r.kind
      if (g.brief) briefings.push(k)
      engine.openChoices(g)
      if (k === 'rank') g = restore(g)
      if (k === 'offer') {
        for (const t of g.teams) {
          assert.equal(new Set(t.offer).size, 3)
          assert(t.offer.every((card) => ['half', 'retry', 'focus', 'clue'].includes(card)))
        }
      }
      if (k === 'art') played.push(k)
      if (k === 'paint' && g.r.leg) g.deadline -= 7000
      for (const p of g.players) {
        if (!engine.eligible(g, p)) continue
        const s = screen(g, p.id)
        if (k === 'art' && played.length === 1) assert.equal(s.allowed.length, 1)
        const v = k === 'pact' ? 'shield' : k === 'draft' ? s.legal[0] : k === 'offer' ? s.offer[0] :
          k === 'first' || k === 'port' ? (p.id === 0 ? 0 : 4) : k === 'stake' ? 0 :
          k === 'paint' ? [[[1, 2], [3, 4]]] : k === 'guess' ? g.teams[p.team].options.indexOf(g.teams[p.team].word) : g.r.key
        assert.equal(send(g, p.id, v), null, k)
      }
      step(g)
    }
    assert.equal(g.r.kind, 'end')
    assert.deepEqual(briefings, ['pact', 'cube', 'side', 'first', ...(n >= 8 ? ['draft'] : []), 'bible', 'offer', 'art', 'paint', 'stake'])
    assert.equal(played.length, 4)
    assert.equal(g.players[0].personal, 300)
    assert.equal(g.players[0].score, 600)
    assert(g.teams.every((t) => t.score === 300))
    assert(g.players.every((p) => p.bonus === 0 && p.score === p.base))
    assert.deepEqual(screen(restore(g)).players, screen(g).players)
    assert.doesNotMatch(mobile(screen(g, 0), false, {}), /秘密任務/)
  }
})

test('先說明再開放：說明中不收件、不倒數、可入房，重整後仍停在說明', () => {
  let now = 0
  const people = Array.from({ length: 8 }, (_, i) => person(i))
  let g = engine.createNight(people, [], () => now)
  const next = () => {
    engine.openChoices(g)
    step(g)
  }
  while (g.r.kind !== 'side') next()
  // The rules come before the question, so neither screen has anything to leak yet.
  assert.equal(g.r.kind, 'side')
  for (const s of [screen(g), screen(g, 0)]) for (const key of ['q', 'options', 'heights', 'clues', 'art']) assert.equal(s[key], undefined)
  while (g.r.kind !== 'first') next()
  assert(screen(g).brief && screen(g, 0).brief)
  now += 600000
  assert.equal(engine.time(g), 15000)
  assert.equal(send(g, 0, 1), 'WRONG_PHASE')
  assert(!pause(g) && !seal(g))
  assert.match(mobile(screen(g, 0), false, {}), /先看大螢幕聽說明/)
  assert.doesNotMatch(mobile(screen(g, 0), false, {}), /id="submit"/)
  g = restore(g)
  g.clock = () => now
  assert(g.brief)
  // Zone limits follow whoever is in the room once the choices open.
  const late = join(g)
  assert(engine.openChoices(g))
  assert(!engine.openChoices(g))
  assert.equal(screen(g, late).waiting, undefined)
  assert.equal(send(g, late, 4), null)
  assert.equal(engine.time(g), 15000)
  now += 5000
  assert.equal(engine.time(g), 10000)
  step(g)
  assert.equal(g.r.kind, 'port')
  step(g)
  assert.equal(g.r.kind, 'first')
  assert(!g.brief, '同一關只在第一輪說明')
  // Rooms saved by older releases keep going without the extra stop.
  const old = room()
  reach(old, 'first')
  assert(!old.brief && old.paused === null)
})

test('頭像只收合法編號，投影看得到誰已送出，看不到選了什麼', () => {
  assert(validLook(0) && validLook(looks - 1))
  for (const bad of [-1, looks, 1.5, '3', null, undefined, NaN]) assert(!validLook(bad))
  assert(validLook(lookOf({ id: 39, look: 'x' })))
  const g = engine.createNight(Array.from({ length: 8 }, (_, i) => person(i)), [], () => 0)
  step(g)
  engine.openChoices(g)
  assert.equal(send(g, 2, 1), null)
  const { crew } = screen(g)
  assert.deepEqual(crew.filter((c) => c.done).map((c) => c.id), [2])
  assert.deepEqual(Object.keys(crew[2]).sort(), ['done', 'id', 'look', 'name', 'online'])
  assert.equal(screen(g, 0).crew, undefined)
  assert.equal(screen(g, 0).solved, undefined)
})

test('戰況頁記住上一次名次，個人戰報的各關分數加總等於賽前總分', () => {
  const g = engine.createNight(Array.from({ length: 8 }, (_, i) => person(i)), [], () => 0)
  const boards = []
  for (let i = 0; i < 100 && g.r.kind !== 'end'; i++) {
    engine.openChoices(g)
    if (g.r.kind === 'board') boards.push(screen(g).players)
    // Player 2 takes the first chapter, player 1 the second.
    const winner = { cube: 2, side: 1 }[g.r.kind]
    if (g.phase === 'play' && winner) assert.equal(send(g, winner, g.r.key), null)
    step(g)
  }
  assert.equal(boards.length, 2)
  assert(boards[0].every((p) => p.was === undefined))
  assert.deepEqual(boards[1].find((p) => p.id === 1).was, [2, 0])
  assert.equal(boards[1].find((p) => p.id === 1).rank, 1)
  for (const p of g.players) {
    const { final } = screen(g, p.id)
    assert.deepEqual(final.chapters.map(([k]) => k), ['cube', 'side', 'port', 'bible', 'art', 'guess'])
    assert.equal(final.chapters.reduce((sum, [, n]) => sum + n, 0), p.base)
    assert.match(mobile(screen(g, p.id), false, {}), /存成戰報圖片/)
  }
  assert.equal(award(screen(g, 2).final.chapters)[0], '透視眼')
  assert.equal(award(screen(g, 5).final.chapters)[0], '勇敢參加')
  const { chapters, ...older } = screen(g, 0).final
  assert.doesNotMatch(mobile({ ...screen(g, 0), final: older }, false, {}), /存成戰報圖片|undefined/)
})

test('八人新房十種說明頁雙語提示，手機不顯示送出按鈕', () => {
  const g = engine.createNight(Array.from({length: 8}, (_, i) => person(i)), [], () => 0)
  const seen = []
  while (g.phase !== 'end') {
    if (g.brief) {
      seen.push(g.r.kind)
      for (const lang of [false, true]) {
        const html = mobile(screen(g, 0), lang, {})
        assert.match(html, /class="lesson/)
        // The projector is Chinese only, so English phones must carry every rule themselves.
        if (lang) assert.doesNotMatch(html.replace(/<div class="hud">.*?<\/div>/, ''), /[一-龥]/)
        assert.match(html, lang ? /Listen first/ : /先看大螢幕/)
        assert.doesNotMatch(html, /id="submit"|undefined/)
      }
      assert(engine.openChoices(g))
    }
    if (g.r.kind === 'bible' && g.phase === 'play') {
      const representative = g.players.find(p => engine.eligible(g, p))
      assert.equal(send(g, representative.id, g.r.key), null)
    }
    step(g)
  }
  assert.deepEqual(seen, ['pact','cube','side','first','draft','bible','offer','art','paint','stake'])
})

for (const hidden of [false, true]) {
  test(hidden ? '選邊站隱藏可能洩題的書名直到揭曉' : '選邊站開題後顯示出處，揭曉前保留答案與解釋', () => {
    const g = engine.createNight([person(0), person(1)], [], () => 0)
    while (g.r.kind !== 'side') {
      engine.openChoices(g)
      step(g)
    }
    const question = drawHans(hans.find((row) => row.hideReference === hidden))
    assert(question.citation)
    Object.assign(g.r, question)
    for (const id of [null, 0]) assert.equal(screen(g, id).reading, undefined)
    assert(engine.openChoices(g))
    for (const id of [null, 0]) {
      const state = screen(g, id)
      assert.equal(state.reading, hidden ? undefined : question.citation)
      assert.equal(state.ref, undefined)
      assert.equal(state.why, undefined)
      assert.equal(state.key, undefined)
    }
    assert(seal(g))
    assert(reveal(g))
    for (const id of [null, 0]) assert.equal(screen(g, id).ref, question.citation)
  })
}

test('密約只有本人看得到，守護、加碼與陷阱照規則結算，多人陷害同一人也只扣一次', (t) => {
  const settle = (pacts, bets, mult) => {
    const g = engine.createNight(Array.from({ length: 8 }, (_, i) => person(i)), [], () => 0)
    step(g)
    assert.equal(g.r.kind, 'pact')
    assert.equal(send(g, 0, 'shield'), 'WRONG_PHASE', '說明中不能簽')
    engine.openChoices(g)
    for (const [id, v] of pacts) assert.equal(send(g, id, v), null)
    assert.equal(send(g, 7, 7), 'INVALID', '不能陷害自己')
    assert.equal(send(g, 7, 99), 'INVALID')
    seal(g)
    reveal(g)
    const host = JSON.stringify(screen(g))
    assert.doesNotMatch(host, /"pact":"|"kind":"trap"/)
    assert.equal(screen(g, 7).mine.pact.kind, 'shield', '沒選就是守護')
    assert(advance(g))
    while (g.r.kind !== 'stake') {
      engine.openChoices(g)
      step(g)
    }
    g.players.forEach((p, i) => (p.base = p.score = 200 - 10 * i))
    engine.openChoices(g)
    for (const [id, v] of bets) assert.equal(send(g, id, v), null)
    seal(g)
    reveal(g)
    const spy = t.mock.method(Math, 'random', () => mult)
    advance(g)
    spy.mock.restore()
    return g
  }
  // Everyone draws the worst return: lose half of the stake.
  const down = settle([[0, 'boost'], [1, 'shield'], [2, 0], [3, 0], [4, 7]], [[0, 20], [1, 20]], 0)
  assert.equal(down.players[1].delta, 0)
  assert.equal(down.players[0].delta, -20)
  assert.equal(down.players[0].bonus, -20)
  assert.equal(down.players[0].score, 160)
  assert.deepEqual([2, 3, 4].map((i) => down.players[i].bonus), [20, 20, 0])
  assert.deepEqual(down.traps, { hit: 2, miss: 1 })
  assert.equal(screen(down, 1).wager, undefined, '頒獎前不先顯示抽籤')
  step(down)
  assert.equal(down.r.kind, 'reveal')
  assert.equal(screen(down).wager, undefined)
  assert.match(mobile(screen(down, 1), false, {}), /守護生效，免扣 19 分/)
  assert.match(mobile(screen(down, 2), false, {}), /陷阱成功/)
  assert.doesNotMatch(mobile(screen(down, 0), false, {}), /守護生效|陷阱成功/)
  // And the best: win half. Boost doubles it, Shield does not.
  const up = settle([[0, 'boost'], [1, 'shield']], [[0, 20], [1, 20]], 0.99)
  assert.equal(up.players[0].delta, 40)
  assert.equal(up.players[1].delta, 19)
  const late = join.call(null, engine.createNight([person(0), person(1)], [], () => 0))
  assert.equal(late, 2)
})

test('八人選秀先公布隊長，回座後才開始計時，連選顯示上一手及名額限制', () => {
  let g = engine.createNight(Array.from({ length: 8 }, (_, i) => person(i)), [], () => 0)
  while (g.r.kind !== 'draft') {
    engine.openChoices(g)
    step(g)
  }
  g = restore(g)
  assert(g.brief)
  assert.equal(g.paused, 8000)
  assert.match(board(screen(g)), /A → B → B → A → A → B/)
  for (const t of g.teams) assert(board(screen(g)).includes(g.players[t.ids[0]].name))
  assert(!seal(g))
  assert.equal(send(g, g.teams[0].ids[0], g.r.pick.ids[0]), 'WRONG_PHASE')
  assert(engine.openChoices(g))
  assert.equal(g.paused, null)
  for (const i of [0, 1]) {
    assert.equal(g.r.pick.index, i)
    const captain = g.players[g.teams[i].ids[0]]
    // Leave a blocked candidate for B’s second pick even when both captains are the same gender.
    const b = g.players[g.teams[1].ids[0]]
    const id = g.r.pick.ids.find(id => (g.players[id].gender === b.gender) === (i === 1))
    assert.equal(send(g, captain.id, id), null)
    step(g)
  }
  assert(!g.brief)
  const [leader, picked] = g.teams[1].ids
  const s = screen(g, leader)
  const zh = mobile(s, false, { selection: [] })
  assert(zh.includes(g.players[picked].name + ' 已加入'))
  assert.match(zh, /再選一位/)
  assert.match(zh, /3\/6/)
  assert(zh.includes(g.players[leader].gender === 'm' ? '男生名額已滿' : '女生名額已滿'))
  assert.match(mobile(s, true, { selection: [] }), /Pick again/)
  assert(!('blockedGender' in screen(g)))
})

test('投影區分示範、改選回覆、能力總覽及系統抽籤', () => {
  const g = engine.createNight([person(0), person(1)], [], () => 0)
  const seen = new Set()
  while (g.r.kind !== 'end') {
    const k = g.r.kind
    if (k === 'side' && g.brief) {
      assert.match(board(screen(g)), /示範題/)
      assert.doesNotMatch(board(screen(g)), /1\/5/)
      seen.add(k)
    }
    engine.openChoices(g)
    if (g.phase === 'play' && ['port', 'offer', 'stake'].includes(k)) {
      assert.match(board(screen(g)), { port: /未回覆留在原區/, offer: /四種能力/, stake: /系統抽籤/ }[k])
      seen.add(k)
    }
    if (['first', 'bible'].includes(k) && g.phase === 'play')
      assert.equal(send(g, g.players.find(p => engine.eligible(g, p)).id, k === 'first' ? 0 : g.r.key), null)
    step(g)
  }
  assert.equal(seen.size, 4)
})

test('傳畫接力在名畫之後，說明時不洩題，每人知道自己的棒次，回放標出作者', () => {
  const people = Array.from({ length: 10 }, (_, i) => person(i))
  const g = engine.createNight(people, [], () => 0)
  const kinds = g.plan.map((r) => r.kind)
  assert.equal(kinds[kinds.indexOf('relay') - 1], 'art')
  assert.deepEqual(kinds.slice(kinds.indexOf('relay'), kinds.indexOf('relay') + 3), ['relay', 'relay', 'scene'])
  while (g.r.kind !== 'paint') {
    engine.openChoices(g)
    step(g)
  }
  assert(g.brief)
  for (const p of g.players) {
    const s = screen(g, p.id)
    assert.equal(s.prompt, undefined)
    assert.equal(s.lineup, undefined)
    assert.match(mobile(s, false, {}), s.role.leg < 0 ? /啦啦隊/ : s.role.leg === s.role.last ? /最後一棒/ : new RegExp('第 ' + (s.role.leg + 1) + ' 棒'))
  }
  const host = screen(g)
  assert.equal(host.round, '1/2')
  assert.equal(host.lineup.length, g.teams.length)
  assert.doesNotMatch(JSON.stringify(host), new RegExp(g.teams.map((t) => t.word[0]).join('|')))
  engine.openChoices(g)
  const drawn = g.teams.map(() => [])
  while (g.r.kind === 'paint' || g.phase === 'play') {
    if (g.r.leg) g.deadline -= 7000
    for (const p of g.players) {
      const s = screen(g, p.id)
      if (!engine.eligible(g, p)) {
        assert.equal(s.prompt ?? s.image ?? s.options, undefined, '沒輪到的人看不到題目、畫作和選項')
        continue
      }
      const t = g.teams[p.team]
      drawn[p.team].push(p.name)
      // Team A guesses right, everyone else guesses wrong.
      const right = t.options.indexOf(t.word)
      assert.equal(send(g, p.id, g.r.kind === 'paint' ? [[[1, 2], [3, 4]]] : t.id === 0 ? right : (right + 1) % 4), null)
    }
    seal(g)
    reveal(g)
    if (g.r.kind === 'guess') break
    advance(g)
  }
  const { chains } = screen(g)
  chains.forEach((c, i) => assert.deepEqual(c.by.map((p) => p.name), drawn[i]))
  assert.deepEqual(chains.map((c) => c.points), g.teams.map((t) => (t.id === 0 ? 50 : 0)))
})

test('時間不夠可在開始前減成一輪傳畫，總分仍是 100，開始後不能再減', () => {
  const g = engine.createNight(Array.from({ length: 4 }, (_, i) => person(i)), [], () => 0)
  while (g.plan[engine.nextIndex(g)]?.kind !== 'relay') {
    engine.openChoices(g)
    step(g)
  }
  if (g.phase === 'play') { seal(g); reveal(g) }
  assert.deepEqual({ ...engine.trimTarget(g), index: 0 }, { kind: 'paint', index: 0, count: 2, paired: false })
  assert(engine.trimRound(g))
  assert.equal(engine.trimTarget(g), null)
  advance(g)
  assert.equal(screen(g).round, '1/1')
  engine.openChoices(g)
  while (g.r.kind !== 'guess') {
    if (g.r.leg) g.deadline -= 7000
    const p = g.players.find((p) => engine.eligible(g, p))
    assert.equal(send(g, p.id, [[[1, 2], [3, 4]]]), null)
    seal(g); reveal(g); advance(g)
  }
  const p = g.players.find((p) => engine.eligible(g, p)), t = g.teams[0], before = t.score
  assert.equal(send(g, p.id, t.options.indexOf(t.word)), null)
  seal(g); reveal(g)
  assert.equal(t.score - before, 100)
  assert(advance(g))
  assert.equal(g.r.scene, 'final')
})
