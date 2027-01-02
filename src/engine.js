import { openingOrder, orderRound, orderSets, orderState } from './order.js'
import { exampleCount } from './examples.js'
import { assignValues, matches, nouns, puzzles, stills, stageOf, clueValue, sceneValue } from './party.js'
import { presentationSeconds, readAloud } from './conductor.js'
import { lengths, winners } from './story.js'
import { shuffle, validDrawing } from './game.js'
import { roundDeck, paintings, words, cards, refs } from './deck.js'
import { assign, balanceOnline, captains, turn, sizes } from './draft.js'
import { lookOf } from './looks.js'
const random = (a) => a[Math.floor(Math.random() * a.length)]
const sum = (a) => a.reduce((a, b) => a + b, 0)
const range = (n) => Array.from({ length: n }, (_, i) => i)
const between = (v, max) => Number.isInteger(v) && v >= 0 && v < max
export const cap = {
  cube: 100,
  side: 100,
  memory: 100,
  port: 100,
  bible: 100,
  art: 100,
  guess: 100,
  mix: 200,
}
// A doubled question must be declared before it is shown.
const doubles = ['bible', 'mix']
const points = { cube: 25, side: 20, memory: 25, port: 25, bible: 25, art: 100, guess: 50, mix: 20 }
const pickSeconds = 8
export const teamKinds = ['bible', 'offer', 'art', 'paint', 'guess', 'mix']
export const cubeMaskAt = 15000
export const time = (g) => Math.max(0, g.paused ?? g.deadline - g.clock())
const members = (g) => g.players.filter((p) => !p.left)
const active = (g) => members(g).filter((p) => p.online)
const online = (g, t) => t.ids.filter((id) => g.players[id].online)
const leader = (g, t) => t.ids[0]
export const rank = (list, p, key = 'score') => 1 + list.filter((x) => x[key] > p[key]).length
const group = (g) => teamKinds.includes(g.r.kind)
const actor = (g, p) => (group(g) ? p.team : p.id)
const elapsed = (g) => g.duration - time(g)
const level = (g) => Math.min(7, Math.floor(elapsed(g) / 2000))
function initPlayer(p, id) {
  Object.assign(p, { id, team: -1, score: 0, personal: 0, left: false })
}
export function entryOpen(g) {
  // Confirming the roster creates teams even when a small room skips the draft.
  return !g.teams.length
}
const waiting = (g, p) => g.seq <= p.waitThrough
export function addLatePlayer(g, p) {
  if (!entryOpen(g)) return 'LOCKED'
  if (g.excluded?.includes(p.name.toLowerCase())) return 'REMOVED'
  if (g.players.length >= 40) return 'FULL'
  initPlayer(p, g.players.length)
  // Anyone arriving after the pacts were signed gets the default one.
  const signed = g.plan.findIndex((r) => r.kind === 'pact')
  if (signed >= 0 && (g.pos > signed || (g.pos === signed && g.phase === 'result'))) p.pact = 'shield'
  // Watch/recall and first pick/switch are indivisible pairs. Seq survives a host restore.
  // Nobody can choose during a briefing, so a newcomer has missed nothing yet.
  const kind = g.brief ? null : g.r.kind
  if (kind === 'watch' || kind === 'first') p.waitThrough = g.seq + 1
  else if (['cube', 'side', 'memory', 'port'].includes(kind)) p.waitThrough = g.seq
  g.players.push(p)
  return null
}
// Saved rooms resume the plan and relay timing in their snapshot.
export function createParty(players, extra = [], clock = () => performance.now(), bank) {
  return create(players, extra, clock, 12, bank)
}

export function createNight(players, extra = [], clock = () => performance.now()) {
  return create(players, extra, clock, 5)
}

export function create(players, extra = [], clock = () => performance.now(), scoringVersion = 4, bank) {
  if (players.length < 2 || players.length > 40) throw Error('2–40 players')
  const plan = []
  function add(kind, seconds, props = {}) {
    plan.push({ kind, seconds, ...props })
  }
  const show = (scene) => add(scene === 'intro' ? 'intro' : 'scene', lengths[scene], { scene })
  const party = scoringVersion >= 6
  const extended = scoringVersion >= 7
  const revised = scoringVersion >= 8
  const warmup = scoringVersion >= 11
  if (warmup) {
    for (const set of [openingOrder(players, shuffle), ...orderSets.slice(1)])
      add('order', 16, orderRound(set, shuffle))
  }
  if (party) add('intro', 12, { scene: 'intro' })
  else show('intro')
  const short = scoringVersion >= 5
  const deck = roundDeck(extra, extended, revised)
  // The film's first card asks what you see, so the cubes open the contest and the quiz follows.
  if (!party) {
    add(short ? 'pact' : 'mission', 30)
    show('solo')
  }
  const cubeTimes = revised ? [20, 30, 40, 45, 50, 55] : extended ? [20, 25, 30, 35, 40, 45, 45, 50, 50, 55] : [20, 25, 30, 30]
  cubeTimes.forEach((sec, i) => {
    const side = i < 2 ? 3 : 4
    // Keep every model within five layers and the voiced totals (up to 65).
    const height = Math.min(5, i + 2)
    const floor = i < 2 || i >= 6 ? 1 : 0
    const max = Math.min(4, height - (i < 2 ? 0 : 1))
    const heights = range(side ** 2).map(() => floor + Math.floor(Math.random() * (max - floor + 1)))
    heights[Math.floor(heights.length / 2)] = height
    add('cube', sec, { heights, key: sum(heights), hide: !party && i === 3 })
  })
  if (short) add('board', 0)
  // Recover 140 seconds across 28 timed questions to make room for the warm-up.
  deck.side.forEach((q, i) => add('side', warmup ? 30 : revised ? 35 : extended || (short && i === 0) ? 30 : 20, q))
  if (short) add('board', 0)
  for (let i = 0; !short && i < 4; i++) {
    const grid = shuffle(range(12)).slice(0, 9)
    const [a, b] = shuffle(range(9))
    const after = [...grid]
    if (i === 1) after[a] = null
    if (i === 2) [after[a], after[b]] = [after[b], after[a]]
    add('watch', 12, { grid, mode: i })
    add('memory', 20, {
      mode: i,
      target: grid[a],
      after: i === 1 || i === 2 ? after : null,
      key: i === 3 ? grid.slice(0, 3) : i === 1 ? grid[a] : a,
      grid,
    })
  }
  // Harbor values are final points. The last round pays double, 100 at most in total.
  for (let i = 0; i < (revised ? 3 : extended ? 10 : 4); i++) {
    const double = !party && i === 3
    const pays = [20, 15, 10, 8, 4].map((n) => (double ? n * 2 : n))
    add('first', extended ? 20 : 15, { pays, double })
    add('port', extended ? 45 : 25, { pays, double })
  }
  if (!party) show('draft')
  add('rank', 0)
  if (party) {
    for (const q of bank?.puzzles ?? shuffle(puzzles()).slice(0, extended ? 8 : 4)) add('bible', warmup ? 40 : revised ? 45 : extended ? 30 : 25, q)
    add('board', 0)
    for (const q of bank?.stills ?? shuffle(stills()).slice(0, extended ? 10 : 4)) add('art', warmup ? 30 : revised ? 35 : extended ? 25 : 20, q)
    add('board', 0)
    if (extended) {
      for (const kind of ['cube', 'side', 'port', 'bible', 'art']) {
        const rounds = plan.filter(r => r.kind === kind)
        const midway = rounds[Math.ceil(rounds.length / 2) - 1]
        plan.splice(plan.indexOf(midway) + 1, 0, { kind: 'board', seconds: 0, midway: true })
      }
    }
    for (let batch = 0; batch < (revised ? 6 : extended ? relayCount(players.length) : 2); batch++) add('relay', 0, { batch })
    add('scene', 20, { scene: 'podium' })
    assignValues(plan)
  } else {
    show('team')
    deck.bible.forEach((q, i) => {
      add('bible', 25, q)
      if (i === 3) add('offer', 20, { batch: 1 })
    })
    paintings().forEach((q) => add('art', 20, q))
    if (!short) add('offer', 20, { batch: 2 })
    for (let i = 0; i < 2; i++) add('relay', 0, { batch: i })
    if (!short) {
      deck.mix.forEach((q, i) => {
        add('mix', 25, q)
        if (i === 4) add('offer', 20, { batch: 3 })
      })
    }
    show('final')
    add('standings', 0)
    add('stake', 25)
    show('podium')
    add('reveal', 0)
  }
  add('end', 0)
  // Rooms saved by older releases keep their own rules. v0.2.0 has no version, v0.3.0 is 2,
  // v0.4.0 and v0.5.0 are 3.
  const g = {
    scoringVersion,
    ...(extended ? { wordDeck: shuffle(nouns.flat()) } : {}),
    players,
    teams: [],
    plan,
    clock,
    seq: 0,
    pos: -1,
    history: [],
    receipts: new Map(),
  }
  players.forEach(initPlayer)
  advance(g)
  return g
}
function relayLine(t, ids, count) {
  // Older snapshots only have the planned lineup, not the actual senders.
  const played = t.firstRelaySenders ?? t.line ?? []
  if (!played.length) return ids.slice(0, count)
  const waiting = ids.filter((id) => !played.includes(id))
  const line = [...waiting, ...played.filter((id) => ids.includes(id))].slice(0, count)
  // Pick the two ends so nobody repeats a role. Both middle legs are redraws.
  const last = t.line.length - 1
  const redraws = played.slice(1, last)
  for (const first of line) {
    if (first === played[0]) continue
    for (const guess of line) {
      if (guess === first || guess === played[last]) continue
      const middle = line.filter((id) => id !== first && id !== guess)
      if (middle.every((id) => !redraws.includes(id))) return [first, ...middle, guess]
    }
  }
  return line
}
// Give a short table the same 24 active relay turns as six four-person relays.
const relayCount = n => 24 / Math.max(2, Math.min(n, 4))
function paintPlan(g, batch, skipShort) {
  const sizes = g.teams.map((t) => online(g, t).length)
  if (!skipShort && sizes.some(n => n < 2)) return []
  const count = g.scoringVersion >= 12 ? Math.min(4, Math.max(2, ...sizes))
    : Math.min(4, ...sizes.filter((n) => !skipShort || n >= 2))
  if (count < 2) return []
  for (const t of g.teams) {
    const ids = online(g, t)
    t.skipped = ids.length < 2
    const offset = batch % Math.max(1, ids.length)
    const rotated = ids.slice(offset).concat(ids.slice(0, offset))
    if (g.scoringVersion >= 12) {
      t.appearances ??= {}
      const chosen = [...rotated].sort((a, b) => (t.appearances[a] ?? 0) - (t.appearances[b] ?? 0)).slice(0, count)
      t.line = t.skipped ? [] : rotated.filter(id => chosen.includes(id))
    } else t.line = t.skipped ? [] : g.scoringVersion >= 7 ? rotated.slice(0, count) : relayLine(t, ids, count)
    if (batch === 0) t.firstRelaySenders = []
    t.substitutes = new Map()
    t.images = []
    t.artists = []
    if (g.scoringVersion >= 6) {
      t.word = g.wordDeck ? g.wordDeck[batch * g.teams.length + t.id] : random(nouns[batch])
      continue
    }
    t.word = random(words[batch])
    t.options = shuffle([t.word, ...shuffle(words[batch].filter((v) => v !== t.word)).slice(0, 3)])
  }
  const stages = relayRounds(g, batch, count)
  if (g.scoringVersion >= 6) {
    for (const stage of stages) if (stage.kind !== 'board') stage.worth = g.plan[g.pos].worth
  }
  return stages
}
// Relays still to come are placeholders. Together with the finished ones they share the chapter's 100 points.
const turns = (g) => g.plan.filter((r) => r.kind === 'relay' || r.kind === 'guess').length
function relayRounds(g, batch, count, batches = turns(g)) {
  const extended = g.scoringVersion >= 7
  // Six relays even at a short table. Share drawing time across the active artists.
  const draw = g.scoringVersion >= 8 ? Math.round(240 / (count - 1)) : 0
  const plan = [{ kind: 'paint', seconds: draw || (extended ? 60 : 45), leg: 0, batch }]
  for (let i = 1; i < count - 1; i++) plan.push({ kind: 'paint', seconds: draw ? draw + 6 : extended ? 56 : 41, leg: i, batch })
  plan.push({ kind: 'guess', seconds: draw ? 60 : extended ? 40 : g.scoringVersion >= 6 ? 30 : 20, leg: count - 1, batch })
  if (g.scoringVersion >= 12)
    for (const leg of plan) leg.seconds = leg.kind === 'guess' ? 30 : leg.leg ? 51 : 55
  if (extended && batch % 2 === 1 && batch + 1 < batches) plan.push({ kind: 'board', seconds: 0, midway: true })
  return plan
}
const current = (g) => g.scoringVersion >= 3
function roll(g, t, batch) {
  if (g.scoringVersion >= 5) return shuffle(['half', 'retry', 'clue', 'focus']).slice(0, 3)
  const relayLength = Math.min(...g.teams.map((t) => online(g, t).length))
  if (current(g)) {
    const pool = ['half', 'retry', 'clue', 'insure', 'double']
    if (g.teams.length > 1) pool.push('peek')
    if (batch === 1) pool.push('focus')
    if (batch < 3 && relayLength >= 3) pool.push('replay')
    return shuffle(pool.filter((k) => !t.cards.includes(k))).slice(0, 3)
  }
  const pool = ['cut', 'half', 'retry', 'clue', 'ref']
  if (batch === 1) pool.push('focus', 'redraw')
  if (batch === 1 && relayLength >= 3) pool.push('replay')
  return shuffle(pool.filter((k) => !t.cards.includes(k))).slice(0, 3)
}
export function riskDelta(amount, mult) {
  // Round equal-sized wins and losses symmetrically, even when the stake is odd.
  return Math.sign(mult - 1) * Math.round(amount * Math.abs(mult - 1))
}
function stakeOptions(g, p) {
  if (!p.base) return [0]
  const leading = rank(members(g), p, 'base') <= Math.ceil(members(g).length / 2)
  if (!g.scoringVersion) return leading ? [0, 20, 50] : [0, 20, 50, 100]
  return leading ? [0, 10, 20] : [0, 10, 20, 30]
}
const briefed = ['order', 'pact', 'side', 'cube', 'first', 'bible', 'offer', 'art', 'paint', 'stake']
// Once per chapter, before its first choice. Rooms with older rules keep their original flow.
const needsBrief = (g, r) =>
  g.scoringVersion >= 5 && briefed.includes(r.kind) && !g.plan.slice(0, g.pos).some((x) => x.kind === r.kind)
const setLimits = (g) => {
  g.limits = g.scoringVersion >= 8 ? [1, 2, 3, 4] : [2, 4, 6, 10].map((n) => Math.max(1, Math.round((active(g).length * n) / 30)))
}
export function openChoices(g) {
  if (!g.brief) return false
  if (g.explain && g.r.kind !== 'draft' && g.r.kind !== 'order') {
    if ((g.example ?? 0) < exampleCount(g.r.kind, g.scoringVersion)) {
      g.example = (g.example ?? 0) + 1
      return true
    }
    delete g.example
    g.explain = false
    return true
  }
  g.explain = false
  g.brief = false
  // Players may have joined or dropped while the host was talking.
  if (g.r.kind === 'first') setLimits(g)
  return pause(g)
}
// Preview the next legal turn without assigning a player or advancing the live draft.
// A candidate of each available gender covers every quota outcome.
function picksAgain(g, pick) {
  if (pick.free.length < 2) return false
  const candidates = new Map(pick.ids.map(id => [g.players[id].gender, id]))
  return [...candidates.values()].every(id => {
    const players = g.players.slice()
    players[id] = { ...players[id] }
    const teams = g.teams.map(t => ({ ids: [...t.ids] }))
    const preview = { players, teams, turn: g.turn + 1 }
    assign(preview, id, pick.index)
    return turn(preview)?.index === pick.index
  })
}
function begin(g, r) {
  g.r = r
  delete g.example
  g.seq++
  g.paused = null
  g.duration = r.seconds * 1000
  g.deadline = g.clock() + g.duration
  g.phase = r.seconds ? 'play' : r.kind === 'end' ? 'end' : 'result'
  // Strategic choices are explained on the projector first. The clock waits for the host.
  g.brief = needsBrief(g, r) || (r.kind === 'draft' && g.scoringVersion >= 5 && g.turn === 0)
  if (g.scoringVersion >= 6) {
    g.explain = g.brief
    g.brief ||= readAloud.includes(r.kind)
  }
  if (g.brief) g.paused = g.duration
  g.answers = new Map()
  if (g.scoringVersion >= 12) g.viewUntil = new Map()
  g.used = new Map()
  g.misses = new Map()
  g.locks = new Map()
  g.gains = []
  g.awarded = []
  g.void = false
  const kind = r.kind
  for (const t of g.teams) {
    delete t.gift
    if (t.armed && doubles.includes(kind)) {
      g.used.set(t.id, 'double')
      t.armed = false
    }
  }
  if (kind === 'first') {
    setLimits(g)
    g.initial = new Map()
  }
  if (kind === 'standings') for (const p of members(g)) p.base = p.score
  if (['board', 'rank', 'standings'].includes(kind) || (g.scoringVersion >= 6 && kind === 'end')) {
    // Keep the last standings the room saw, so the next ones can show who moved.
    g.before = g.seen ?? {}
    g.seen = Object.fromEntries(members(g).map((p) => [p.id, [rank(members(g), p), p.score]]))
  }
  if (kind === 'offer')
    for (const t of g.teams)
      t.offer = t.canDraw ? roll(g, t, r.batch) : []
  if (['bible', 'mix', 'art'].includes(kind))
    for (const t of g.teams) {
      // Keep one speaking order across chapters so the same members do not always start.
      t.queue ??= [...t.ids]
      t.sender = undefined
    }
  if (kind === 'stake') for (const p of members(g)) p.bet = 0
  // Earlier rooms go straight to reveal. New rooms settle before the private projector sequence.
  if (g.scoringVersion >= 6 && r.scene === 'podium') {
    for (const p of members(g)) p.base = p.score
  } else if (r.scene === 'podium' || (kind === 'reveal' && g.plan[g.pos - 1]?.scene !== 'podium')) finish(g)
}
export function nextIndex(g) {
  const at = g.pos + 1
  const skip = g.phase === 'result' && g.plan[at]?.kind === 'offer' && !g.teams.some((t) => t.canDraw)
  return skip ? at + 1 : at
}
export function remainingSeconds(g, k, drop = false, page = 0) {
  const players = g.r.kind === 'rank' && drop ? active(g) : members(g)
  const n = players.length
  let seconds = g.phase === 'play' ? time(g) / 1000 : 0
  // Picks run outside the plan. A live or sealed pick still has an unassigned player.
  if (!g.teams.length) {
    const choices = sizes(n)
    if (!choices.includes(k)) k = choices[0]
    if (k > 1) seconds += (n - k) * pickSeconds
  } else if (g.r.kind === 'draft') {
    const free = players.filter((p) => p.team === -1).length
    seconds += (free - Number(g.phase !== 'result')) * pickSeconds
  }
  const future = g.plan.slice(nextIndex(g))
  // Unopened relays are zero-second placeholders. Expanded legs already have their own times.
  const relays = future.filter((r) => r.kind === 'relay')
  if (relays.length) {
    const counts = g.teams.length && g.r.kind !== 'draft' ? g.teams.map((t) => online(g, t).length) : [n]
    const available = counts.filter((count) => count >= 2)
    if (available.length) {
      const count = g.scoringVersion >= 12 ? Math.min(4, Math.max(...available)) : Math.min(4, ...available)
      const batches = g.scoringVersion === 7 && !g.teams.length ? relayCount(n) : turns(g)
      const pending = range(batches - relays[0].batch).flatMap(i => relayRounds(g, relays[0].batch + i, count, batches))
      future.splice(future.indexOf(relays[0]), relays.length, ...pending)
    }
  }
  if (g.scoringVersion >= 7) {
    seconds += presentationSeconds(g, future, n, g.teams.length ? g.teams : range(k), page, briefed)
  }
  return seconds + sum(future.map(r => r.seconds))
}
export function advance(g, k, drop = false, skipShort = false) {
  if (g.phase && g.phase !== 'result') return false
  if (g.r?.kind === 'rank') {
    const players = drop ? active(g) : members(g)
    if (players.length < 2 || !sizes(players.length).includes(k)) return false
    if (drop) for (const p of g.players) if (!p.online) p.left = true
    // Late entries and confirmed exclusions can change the size of a trial room.
    if (g.scoringVersion === 7 && relayCount(players.length) !== turns(g)) {
      const relays = range(relayCount(players.length)).map(batch => ({ kind: 'relay', seconds: 0, batch }))
      g.plan.splice(g.plan.findIndex(r => r.kind === 'relay'), turns(g), ...relays)
      assignValues(g.plan, 'guess')
    }
    captains(g, k)
  }
  if (g.r?.kind === 'rank' || g.r?.kind === 'draft') {
    const pick = turn(g)
    if (pick) {
      const lastTeam = g.r.pick?.index
      begin(g, { kind: 'draft', seconds: pickSeconds, pick, lastTeam, consecutive: picksAgain(g, pick) })
      return true
    }
    const moved = g.scoringVersion >= 12 ? balanceOnline(g) : undefined
    begin(g, { kind: 'teams', seconds: 0, moved })
    return true
  }
  const from = g.pos
  g.pos = nextIndex(g)
  const r = g.plan[g.pos]
  if (!r) return false
  if (r.kind === 'relay') {
    const plan = paintPlan(g, r.batch, skipShort)
    if (!plan.length) {
      g.pos = from
      return false
    }
    g.plan.splice(g.pos, 1, ...plan)
  }
  if (g.r?.kind === 'guess') for (const t of g.teams) t.images = []
  // A shortened route may leave no team drawing the final leg.
  if (g.scoringVersion >= 12)
    while (g.plan[g.pos].kind === 'paint' && !g.teams.some(t => due(g, t, g.plan[g.pos]))) g.pos++
  // If every team sat out, record one zero without waiting through empty legs.
  if (['paint', 'guess'].includes(g.plan[g.pos].kind) && g.teams.every((t) => t.skipped)) {
    while (g.plan[g.pos].kind === 'paint') g.pos++
    begin(g, g.plan[g.pos])
    if (g.brief) openChoices(g)
    seal(g)
    return reveal(g)
  }
  begin(g, g.plan[g.pos])
  return true
}
// A result is the only safe moment to shorten the next set. Keep both halves
// of a memory or harbor round together, and never remove a card checkpoint.
export function trimTarget(g) {
  if (g.phase !== 'result' || g.r.kind === 'rank' || g.r.kind === 'draft') return null
  let at = nextIndex(g)
  while (['scene', 'board'].includes(g.plan[at]?.kind)) at++
  const next = g.plan[at]?.kind
  if (next === 'relay') {
    // Before the first relay the host may keep just one.
    const first = g.plan.findIndex((r) => r.kind === 'relay')
    const count = g.plan.filter((r) => r.kind === 'relay').length
    if (g.scoringVersion < 5 || count < 2 || g.plan.some((r) => r.kind === 'guess')) return null
    return { kind: 'paint', index: first + count - 1, count, paired: false }
  }
  if (!['cube', 'side', 'watch', 'first', 'bible', 'art', 'mix'].includes(next)) return null
  const kind = { watch: 'memory', first: 'port' }[next] ?? next
  const rounds = g.plan.filter((r) => r.kind === kind && !r.void)
  if (g.plan.slice(0, at).some((r) => r.kind === kind)) return null
  if (rounds.length <= (kind === 'mix' ? 7 : 3)) return null
  // Retain personal questions from the private pack, the team clue round,
  // the first five mixed rounds and at least one late Scripture card target.
  const index = g.plan.findLastIndex(
    (r, i) =>
      i >= at &&
      r.kind === kind &&
      !r.source &&
      (!r.clues || g.scoringVersion >= 6) &&
      !r.double &&
      g.plan[i + 1]?.kind !== 'offer' &&
      (kind !== 'mix' || (i > g.plan.findLastIndex((q) => q.kind === 'offer') && !r.ref)),
  )
  if (index < at) return null
  return { kind, index, count: rounds.length, paired: next !== kind }
}
export function trimRound(g) {
  const target = trimTarget(g)
  if (!target) return false
  const { index, paired } = target
  const start = index - Number(paired)
  g.plan.splice(start, paired ? 2 : 1)
  if (g.plan[start - 1]?.midway) g.plan.splice(start - 1, 1)
  if (g.scoringVersion >= 6) assignValues(g.plan, target.kind === 'paint' ? 'guess' : target.kind)
  return true
}
export function replayIntro(g) {
  if (g.r.kind !== 'intro' || g.phase !== 'result') return false
  begin(g, g.r)
  return true
}
export function changeSender(g, team) {
  if (!['bible', 'mix', 'art'].includes(g.r.kind) || g.phase !== 'play' || g.answers.has(team)) return false
  const t = g.teams[team]
  if (!t || online(g, t).length < 2) return false
  const id = rep(g, t)
  t.queue.push(...t.queue.splice(t.queue.indexOf(id), 1))
  // Put the chosen representative ahead of absent players until this round is sealed.
  const chosen = rep(g, t)
  t.queue.unshift(...t.queue.splice(t.queue.indexOf(chosen), 1))
  return true
}
export function pause(g) {
  if (g.phase !== 'play' || g.brief) return false
  if (g.paused === null) g.paused = time(g)
  else {
    g.deadline = g.clock() + g.paused
    g.paused = null
  }
  return true
}
function draftTurn(g) {
  const { ids, index } = g.r.pick
  const picker = online(g, g.teams[index])[0]
  const available = ids.filter(id => g.players[id].online)
  return { picker, available, host: picker === undefined || !available.length }
}
export function hostDraft(g, id) {
  if (!(g.scoringVersion >= 12) || g.r.kind !== 'draft' || g.phase !== 'play' || g.brief || g.answers.size) return false
  const { host, available } = draftTurn(g)
  if (!host || !(available.length ? available : g.r.pick.ids).includes(id)) return false
  g.answers.set(-1, id)
  if (g.paused !== null) pause(g)
  return true
}
function due(g, t, r = g.r) {
  return !t.skipped && (!(g.scoringVersion >= 12) || r.kind === 'guess' || r.leg < t.line.length - 1)
}
export function relayComplete(g) {
  if (!(g.scoringVersion >= 12) || g.phase !== 'play' || g.brief || !['paint','guess'].includes(g.r.kind)) return false
  const teams = g.teams.filter(t => due(g, t))
  return teams.length > 0 && teams.every(t => g.answers.has(t.id))
}
// Once every submission is locked, display a fresh three seconds even if
// the last image arrived via auto-submit just before the original deadline.
export function startHandoff(g) {
  if (g.paused !== null || g.handoffSeq === g.seq || !relayComplete(g)) return false
  const now = g.clock()
  g.handoffSeq = g.seq
  g.duration = elapsed(g) + 3000
  g.deadline = now + 3000
  return true
}
function relayLeg(g, t) {
  return g.r.kind === 'guess' ? t.line.length - 1 : g.r.leg
}
function replacement(g, t) {
  if (!due(g, t)) return
  const leg = relayLeg(g, t)
  if (g.answers.has(t.id)) return t.artists[leg]
  const planned = t.line[leg]
  if (g.players[planned].online) return planned
  const available = online(g, t).sort((a, b) => (t.appearances[a] ?? 0) - (t.appearances[b] ?? 0))
  const reserve = available.find(i => !t.line.includes(i) &&
    (!t.substitutes.has(i) || (g.r.kind === 'paint' && t.substitutes.get(i) === leg)))
  if (reserve !== undefined) return reserve
  if (g.r.kind === 'guess') {
    // A redrawer saw a picture, never the answer. Even a disconnected
    // artist who only viewed the word must not receive the guessing form.
    return available.find(i => t.substitutes.get(i) !== 0)
  }
  // Keep the final guesser free and shorten just this team's path.
  return t.line.slice(leg + 1, -1).find(i => g.players[i].online)
}
function takeLeg(g, t, id) {
  const leg = relayLeg(g, t)
  if (t.line[leg] === id) return
  const later = t.line.indexOf(id, leg + 1)
  if (later !== -1) t.line.splice(later, 1)
  t.line[leg] = id
}
function rep(g, t) {
  if (g.r.kind === 'offer') return leader(g, t)
  if (['paint', 'guess'].includes(g.r.kind)) {
    if (g.scoringVersion >= 12) return replacement(g, t)
    if (t.skipped) return undefined
    const id = t.line[g.r.leg]
    if (g.players[id].online) return id
    const reserves = online(g, t).filter(
      (i) => !t.line.includes(i) && (!t.substitutes.has(i) || t.substitutes.get(i) === g.r.leg),
    )
    return reserves.find((i) => !t.firstRelaySenders?.includes(i)) ?? reserves[0]
  }
  return t.sender ?? t.queue.find((i) => g.players[i].online)
}
// The public face of a team: whoever answers for it this time.
function sender(g, t) {
  const p = g.players[g.phase === 'play' ? rep(g, t) : t.sender]
  return { id: t.id, team: true, ...(p ? { name: p.name, look: lookOf(p) } : {}) }
}
export function eligible(g, p) {
  if (!p?.online || p.left || g.phase !== 'play' || waiting(g, p)) return false
  const r = g.r
  if (['watch', 'intro', 'scene'].includes(r.kind)) return false
  if (r.kind === 'draft') {
    if (!(g.scoringVersion >= 12)) return p.id === leader(g, g.teams[r.pick.index])
    const { host, picker } = draftTurn(g)
    return !host && p.id === picker && !g.answers.size
  }
  if (r.kind === 'port') return g.initial.has(p.id)
  if (group(g)) {
    const t = g.teams[p.team]
    if (!t || rep(g, t) !== p.id) return false
    if (r.kind === 'offer') return t.canDraw
    if (r.kind === 'guess') return !!t.images.at(-1)
  }
  return true
}
function abilities(g, t) {
  const r = g.r
  if (g.used.has(t.id)) return []
  return t.cards.filter((k) => {
    if (k === 'focus') return r.kind === 'art' && !g.locks.has(t.id) && level(g) < 7
    if (k === 'redraw') return r.kind === 'offer' && r.batch === 2 && t.canDraw
    if (k === 'replay') return r.kind === 'paint' && r.leg > 0 && elapsed(g) < 6000
    if (!['bible', 'mix', 'art'].includes(r.kind) || (r.kind === 'art' && !current(g) && !g.locks.has(t.id)))
      return false
    if (k === 'double') return false
    if (k === 'insure' || k === 'peek') return true
    if (k === 'ref') return !!r.ref && !r.hideReference
    if (k === 'clue') return !!r.hint
    return r.options.length === 4
  })
}
// Between questions the next representative may stake a double on what comes next.
function canArm(g, p) {
  const t = g.teams[p.team]
  return (
    g.phase === 'result' &&
    !!t &&
    !t.armed &&
    t.cards.includes('double') &&
    doubles.includes(g.plan[nextIndex(g)]?.kind) &&
    (t.queue ?? t.ids).find((i) => g.players[i].online) === p.id
  )
}
function hiddenFor(g, t) {
  const key = g.used.get(t.id)
  if (key === 'retry' && g.misses.has(t.id)) return [g.misses.get(t.id)]
  if (!['half', 'cut'].includes(key)) return []
  return t.disabled
}
function costs(g, t, k) {
  t.cards.splice(t.cards.indexOf(k), 1)
  g.used.set(t.id, k)
  if (k === 'redraw') {
    const same = roll(g, t, 2)
    if (same.every((v) => t.offer.includes(v)))
      same[0] = random(['cut', 'half', 'retry', 'clue', 'ref'].filter((x) => !t.offer.includes(x)))
    t.offer = same
  }
  if (['cut', 'half'].includes(k))
    t.disabled = shuffle(range(4).filter((i) => i !== g.r.key)).slice(0, k === 'cut' ? 1 : 2)
}
// A coloured line starts with [swatch, width]. All remaining pairs are points.
const drawingOK = (g, v) => validDrawing(v) && (!(g.scoringVersion >= 6) || v.every(line =>
  line.length > 1 && between(line[0][0], 10) && [4, 9, 18].includes(line[0][1])))
function valid(g, p, v) {
  const r = g.r,
    t = g.teams[p.team]
  switch (r.kind) {
    case 'pact':
      return v === 'shield' || v === 'boost' || (between(v, g.players.length) && p.id !== v && !g.players[v].left)
    case 'mission':
      return v === 'observe' || v === 'risk' || (between(v, g.players.length) && p.id !== v)
    case 'order':
      return Array.isArray(v) && v.length === 4 && new Set(v).size === 4 && v.every(i => between(i, 4))
    case 'cube':
      return between(v, 100)
    case 'memory':
      return r.mode === 3
        ? Array.isArray(v) && v.length === 3 && new Set(v).size === 3 && v.every((x) => between(x, 12))
        : between(v, r.mode === 1 ? 12 : 9)
    case 'first':
    case 'port':
      return between(v, 5)
    case 'draft':
      return r.pick.ids.includes(v) && (!(g.scoringVersion >= 12) || g.players[v].online)
    case 'offer':
      return t.offer.includes(v)
    case 'paint':
      return (!r.leg || elapsed(g) >= (g.viewUntil?.get(p.id) ?? (g.used.get(t.id) === 'replay' ? 9000 : 6000))) && drawingOK(g, v)
    case 'guess':
      if (g.scoringVersion >= 6) return typeof v === 'string' && v.length <= 48 && v.trim().length > 0 && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)
      return between(v, 4)
    case 'stake':
      return stakeOptions(g, p).includes(v)
    default:
      return between(v, r.options.length) && (!t || !hiddenFor(g, t).includes(v))
  }
}
// Only the transport's bound player index is authoritative. No host command enters here.
export function submit(g, id, msg) {
  return receive(g, id, msg) === null
}
// Retain a compact submission fingerprint, never the drawing itself after replay.
function signature(msg) {
  const data = JSON.stringify([msg.seq, msg.type, msg.value])
  if (data.length <= 96 && !Array.isArray(msg.value?.[0])) return data
  let a = 0,
    b = 0
  for (let i = 0; i < data.length; i++) {
    a = Math.imul(a ^ data.charCodeAt(i), 16777619)
    b = (Math.imul(b, 31) + data.charCodeAt(i)) | 0
  }
  return [data.length, a, b].join(':')
}
export function receive(g, id, msg) {
  const p = g.players[id]
  if (!p?.online || p.left) return 'OFFLINE'
  if (!msg || !Number.isSafeInteger(msg.seq)) return 'WRONG_PHASE'
  if (
    typeof msg.uid !== 'string' ||
    !/^[-a-z0-9]{1,64}$/i.test(msg.uid) ||
    !['submit', 'lock', 'use'].includes(msg.type)
  )
    return 'INVALID'
  const v = msg.value
  if (g.scoringVersion >= 6 && msg.type !== 'submit') return 'INVALID'
  if (msg.type === 'lock' && v !== null) return 'INVALID'
  if (msg.type === 'use' && typeof v !== 'string') return 'INVALID'
  if (
    msg.type === 'submit' &&
    !Number.isInteger(v) &&
    typeof v !== 'string' &&
    !(Array.isArray(v) && (v.length === 3 || (g.r.kind === 'order' && v.length === 4)) && v.every(Number.isInteger)) &&
    !validDrawing(v)
  )
    return 'INVALID'
  if (typeof v === 'string' && v.length > (g.r.kind === 'guess' && g.scoringVersion >= 6 ? 48 : 24)) return 'INVALID'
  const key = id + ':' + msg.uid,
    seen = g.receipts.get(key),
    payload = signature(msg)
  if (seen) return seen.payload === payload ? seen.reason : 'DUPLICATE'
  if (g.receipts.size >= 40000) return 'FULL'
  const reason = msg.seq === g.seq ? applyCommand(g, p, msg) : 'WRONG_PHASE'
  g.receipts.set(key, { payload, reason })
  return reason
}
function lock(g, a) {
  g.locks.set(a, { at: elapsed(g), pts: 100 - level(g) * 10 })
}
function applyCommand(g, p, msg) {
  const r = g.r,
    t = g.teams[p.team]
  const a = actor(g, p),
    v = msg.value
  if (msg.type === 'use' && v === 'double' && canArm(g, p)) {
    t.cards.splice(t.cards.indexOf(v), 1)
    t.armed = true
    return null
  }
  if (g.paused !== null || g.phase !== 'play') return 'WRONG_PHASE'
  if (!time(g)) return 'LATE'
  if (!eligible(g, p)) return 'FORBIDDEN'
  if (g.answers.has(a)) return 'DUPLICATE'
  if (r.kind === 'art' && g.locks.has(a) && elapsed(g) >= g.locks.get(a).at + 5000) return 'LATE'
  if (msg.type === 'use') {
    if (!group(g) || !abilities(g, t).includes(v)) return 'FORBIDDEN'
    costs(g, t, v)
  } else if (msg.type === 'lock') {
    if (r.kind !== 'art' || current(g) || g.locks.has(a)) return 'INVALID'
    if (elapsed(g) >= 19000) return 'LATE'
    lock(g, a)
  } else if (msg.type === 'submit') {
    if ((r.kind === 'art' && !current(g) && !g.locks.has(a)) || !valid(g, p, v)) return 'INVALID'
    if (g.used.get(a) === 'retry' && !g.misses.has(a) && v !== r.key) g.misses.set(a, v)
    else {
      g.answers.set(a, v)
      // The answer itself fixes the value, so waiting for a clearer picture always costs points.
      if (r.kind === 'art' && current(g)) lock(g, a)
      if (r.kind === 'bible' && r.worth) g.locks.set(a, { pts: clueValue(r.worth, stageOf(elapsed(g))) })
      if (['bible', 'mix', 'art'].includes(r.kind)) t.sender = p.id
      if (r.batch === 0 && (r.kind === 'paint' || r.kind === 'guess')) t.firstRelaySenders?.push(p.id)
      if (r.kind === 'paint') t.substitutes.set(p.id, r.leg)
      if (['paint', 'guess'].includes(r.kind)) {
        if (g.scoringVersion >= 12) {
          takeLeg(g, t, p.id)
          t.appearances[p.id] = (t.appearances[p.id] ?? 0) + 1
          t.artists[relayLeg(g, t)] = p.id
        } else (t.artists ??= [])[r.leg] = p.id
      }
    }
  } else return 'INVALID'
  return null
}
function count(map) {
  return range(5).map((i) => [...map.values()].filter((v) => v === i).length)
}
function gain(g, i, v) {
  const r = g.r,
    miss = g.scoringVersion >= 4 ? -20 : -10
  if (v === undefined) return group(g) && g.used.get(i) === 'double' ? miss : 0
  if (r.kind === 'port') {
    const n = count(g.answers)[v]
    return n > (g.limits[v] ?? Infinity) ? 0 : (r.pays ?? [25, 18, 12, 7, 3])[v]
  }
  if (r.worth) {
    if (r.kind === 'guess') return matches(g.teams[i].word, v) ? r.worth : 0
    if (!right(g, i)) return 0
    if (r.kind === 'art') return sceneValue(r.worth, (100 - g.locks.get(i).pts) / 10)
    if (r.kind === 'bible') return g.locks.get(i).pts
    return r.worth
  }
  if (r.kind === 'guess') return g.teams[i].options[v] === g.teams[i].word ? 50 : 0
  const worth = r.kind === 'art' ? g.locks.get(i).pts : points[r.kind]
  const card = g.used.get(i)
  if (right(g, i)) return group(g) && card === 'double' ? worth * 2 : worth
  if (!group(g)) return 0
  return card === 'double' ? miss : card === 'insure' ? Math.floor(worth / 2) : 0
}
const right = (g, i) => g.answers.has(i) && JSON.stringify(g.answers.get(i)) === JSON.stringify(g.r.key)
export const roundScore = value => Math.round(value * 100) / 100

// Map insertion order is host receipt order, including after a saved room resumes.
// Staying keeps the original place. Only actual switches join the new zone's queue.
function applyAnswerOrder(g) {
  const seats = g.r.kind === 'port'
  const order = seats
    ? [...g.initial.keys()].filter(id => g.initial.get(id) === g.answers.get(id))
        .concat([...g.answers.keys()].filter(id => g.initial.get(id) !== g.answers.get(id)))
    : [...g.answers.keys()]
  const queues = new Map()
  for (const id of order) {
    if (!g.gains[id]) continue
    const zone = seats ? g.answers.get(id) : 0
    if (!queues.has(zone)) queues.set(zone, [])
    queues.get(zone).push(id)
  }
  for (const ids of queues.values()) {
    // First gets the current tier ceiling, last gets 85%. Keep hundredths for 40 players.
    for (let i = 1; i < ids.length; i++) {
      const id = ids[i]
      const steps = ids.length - 1
      g.gains[id] = Math.round(g.gains[id] * (100 * steps - 15 * i) / steps) / 100
    }
  }
}
// One chapter's scaled score for a player or a team.
function chapter(g, k, i, extra = 0) {
  const rounds = g.history.filter((h) => h.kind === k)
  const valid = g.plan.filter((r) => r.kind === k && !r.void)
  const most = g.scoringVersion >= 6
    ? sum((k === 'guess' ? g.plan.filter(r => r.kind === 'relay' || r.kind === 'guess') : valid).map(r => r.worth))
    : k === 'guess' ? turns(g) * points[k] : sum(valid.map((r) => r.pays?.[0] ?? points[k]))
  const earned = sum(rounds.map((h) => h.gains[i] || 0)) + extra
  const scaled = most ? earned * cap[k] / most : 0
  const score = g.scoringVersion >= 10 ? roundScore(scaled) : Math.round(scaled)
  // Doubled questions can overshoot either end. A chapter never leaves 0 to its cap.
  return Math.min(cap[k], Math.max(0, score))
}
// A later void changes the denominator. Replay each prefix with the final
// chapter weights so that rounding and rescaling agree with the final board.
export function roundPoints(g) {
  const replay = { ...g, history: [] }
  const last = new Map()
  return g.history.map(h => {
    replay.history.push(h)
    const before = last.get(h.kind)
    const actors = teamKinds.includes(h.kind) ? g.teams : g.players
    const current = actors.map((_, i) => chapter(replay, h.kind, i))
    last.set(h.kind, current)
    return current.map((score, i) => roundScore(score - (before?.[i] ?? 0)))
  })
}
function refreshScores(g) {
  const totals = (i, team) => roundScore(sum(Object.keys(cap).filter((k) => teamKinds.includes(k) === team).map((k) => chapter(g, k, i))))
  for (const t of g.teams) t.score = totals(t.id, true)
  for (const p of members(g)) {
    p.personal = totals(p.id, false)
    p.score = roundScore(p.personal + (g.teams[p.team]?.score || 0))
  }
}
export function seal(g) {
  if (g.phase !== 'play' || g.paused !== null) return false
  if (['bible', 'mix', 'art'].includes(g.r.kind))
    for (const t of g.teams) {
      const sender = rep(g, t)
      if (sender !== undefined) t.queue.push(...t.queue.splice(t.queue.indexOf(sender), 1))
    }
  if (g.r.kind === 'port') for (const [id, v] of g.initial) if (!g.answers.has(id)) g.answers.set(id, v)
  if (g.scoringVersion >= 12 && g.r.kind === 'draft' && !g.answers.size && draftTurn(g).host) {
    g.paused = g.duration
    return true
  }
  if ((g.r.kind === 'paint' && missing(g).length) ||
      (g.scoringVersion >= 12 && g.r.kind === 'guess' && missing(g).some(t => rep(g, t) === undefined))) {
    g.phase = 'retry'
    return true
  }
  g.phase = 'sealed'
  return true
}
const missing = g => g.teams.filter(t => due(g, t) && !g.answers.has(t.id))
function canShorten(g) {
  return g.scoringVersion >= 12 && g.phase === 'retry' && g.r.kind === 'paint' &&
    g.r.leg > 0 && missing(g).every(t => t.images.length)
}
export function shortenPaint(g) {
  if (!canShorten(g)) return false
  for (const t of missing(g)) t.line.splice(g.r.leg, t.line.length - 1 - g.r.leg)
  g.phase = 'sealed'
  return reveal(g) && advance(g)
}
export function retryPaint(g, skipMissing = false) {
  if (g.phase !== 'retry') return false
  const sent = g.answers
  for (const [id, key] of g.used) if (!sent.has(id)) g.teams[id].cards.push(key)
  if (skipMissing) {
    for (const t of missing(g)) t.skipped = true
    g.phase = 'sealed'
    return reveal(g) && (g.r.kind === 'guess' || advance(g))
  }
  begin(g, g.r)
  if (g.scoringVersion >= 12) g.explain = false
  g.answers = sent
  return true
}
export function reveal(g, voided = false) {
  if (g.phase !== 'sealed') return false
  const r = g.r,
    kind = r.kind
  if (voided) {
    if (
      !points[kind] ||
      kind === 'guess' ||
      (kind === 'cube' && g.plan.filter((x) => x.kind === 'cube' && !x.void).length < 2) ||
      (kind === 'memory' && g.plan.filter((x) => x.kind === 'memory' && !x.void).length < 2) ||
      (kind === 'port' && g.plan.filter((x) => x.kind === 'port' && !x.void).length <= 2)
    )
      return false
    for (const [id, key] of g.used) g.teams[id].cards.push(key)
    g.used.clear()
    g.void = r.void = true
    refreshScores(g)
  } else if (points[kind]) {
    const actors = group(g) ? g.teams : g.players
    const previous = actors.map((actor) => actor.score)
    g.gains = actors.map((_, i) => gain(g, i, g.answers.get(i)))
    if (g.scoringVersion >= 10) applyAnswerOrder(g)
    g.history.push({
      kind, seq: g.seq, gains: g.gains,
      ...(!group(g) ? { answered: [...g.answers.keys()] } : {}),
      ...(r.pays ? { high: r.pays[1] } : {}),
    })
    refreshScores(g)
    g.awarded = actors.map((actor, i) => roundScore(actor.score - previous[i]))
  }
  if (kind === 'pact') for (const p of g.players) p.pact = g.answers.get(p.id) ?? 'shield'
  if (kind === 'mission') for (const p of g.players) p.mission = g.answers.get(p.id)
  if (kind === 'first') g.initial = new Map(g.answers)
  if (kind === 'draft') {
    const pick = r.pick
    const chosen = g.scoringVersion >= 12
      ? g.answers.values().next().value ?? random(draftTurn(g).available)
      : g.answers.get(leader(g, g.teams[pick.index])) ?? random(pick.ids)
    assign(g, chosen, pick.index)
    g.turn++
  }
  if (kind === 'paint') for (const t of g.teams) if (due(g, t)) t.images.push(g.answers.get(t.id))
  if (kind === 'guess' && g.scoringVersion >= 12) {
    // An online guesser who ran out of time still played this turn.
    for (const t of missing(g)) {
      const id = rep(g, t)
      if (id !== undefined) t.appearances[id] = (t.appearances[id] ?? 0) + 1
    }
  }
  if (['bible', 'mix', 'art'].includes(kind)) {
    const drawing = g.plan[g.pos + 1]
    for (const t of g.teams) {
      t.canDraw = !g.void && right(g, t.id)
      if (current(g) && drawing?.kind === 'offer' && !g.void && !t.canDraw) {
        t.gift = roll(g, t, drawing.batch)[0]
        t.cards.push(t.gift)
      }
    }
  }
  if (kind === 'offer')
    for (const t of g.teams)
      if (t.canDraw) {
        t.cards.push(g.answers.get(t.id) ?? t.offer[0])
        t.canDraw = false
      }
  if (kind === 'stake') for (const p of members(g)) p.bet = g.answers.get(p.id) ?? 0
  g.phase = 'result'
  return true
}
export const trapPoints = 20
const topCount = (n) => Math.ceil(n / 4)
function finish(g) {
  const players = members(g)
  const legacy = !g.scoringVersion
  const returns = legacy ? [0, 0.5, 1.5, 2] : [0.5, 0.75, 1.25, 1.5]
  for (const p of players) {
    const observed = (kind) => {
      const rounds = g.history.filter((h) => h.kind === kind)
      const right = rounds.filter((h) => h.gains[p.id] > 0).length
      if (legacy) return right > 0
      // One miss per set. A set cut to a single round must be right.
      if (g.scoringVersion >= 4) return right > 0 && right >= rounds.length - 1
      return rounds.length > 0 && right * 2 >= rounds.length
    }
    const ports = g.history.filter((h) => h.kind === 'port' && h.gains[p.id] > 0)
    const highPorts = ports.filter((h) => h.gains[p.id] >= (h.high ?? 18)).length
    const target = players.find((t) => t.id === p.mission)
    const ok =
      p.mission === 'observe'
        ? observed('cube') && observed('memory')
        : p.mission === 'risk'
          ? ports.length >= 2 && highPorts >= (legacy ? 2 : 1)
          : target && rank(players, target, 'base') <= Math.ceil(players.length / 4)
    const amount = Math.round((p.base * p.bet) / 100),
      mult = amount ? random(returns) : 1
    p.delta = legacy ? Math.round(amount * mult) - amount : riskDelta(amount, mult)
    p.bonus = ok ? 60 : 0
    if (p.pact === 'shield' && p.delta < 0) p.delta = 0
    if (p.pact === 'boost' && p.delta > 0) p.delta *= 2
    p.amount = amount
    p.mult = mult
    p.score = p.base + p.delta + p.bonus
  }
  // Traps are judged on the standings before the wagers. One player loses 30 at most, however many aimed.
  const caught = (p) => rank(players, p, 'base') <= topCount(players.length)
  g.traps = { hit: 0, miss: 0 }
  const trapped = new Set()
  for (const p of players) {
    if (typeof p.pact !== 'number') continue
    const target = players.find((t) => t.id === p.pact)
    p.sprung = !!target && caught(target)
    g.traps[p.sprung ? 'hit' : 'miss']++
    if (!p.sprung) continue
    p.bonus += trapPoints
    trapped.add(target)
  }
  for (const p of trapped) {
    p.trapped = true
    p.bonus -= trapPoints
  }
  for (const p of players) p.score = Math.max(0, p.base + p.delta + p.bonus)
}
// Construct a fresh allow-listed view per recipient. Never spread a player, team or round.
export function screen(g, id = null, saveReserve) {
  const p = g.players[id],
    host = id === null,
    r = g.r,
    k = r.kind
  if (!host && (!p || p.left)) return { phase: 'removed' }
  const t = g.teams[p?.team],
    a = host ? null : actor(g, p)
  const result = g.phase === 'result' && !g.void
  const rounds = g.plan.filter((x) => x.kind === k)
  const out = {
    scoringVersion: g.scoringVersion ?? 1,
    round: rounds.length > 1 ? rounds.indexOf(r) + 1 + '/' + rounds.length : '',
    phase: g.phase,
    seq: g.seq,
    // Older phones already display a read-only screen for intro. Keep the new
    // scene identifier separate so a cached client never sees an unknown kind.
    kind: host ? k : ({ scene: 'intro', board: 'rank' }[k] ?? k),
    duration: g.duration,
    left: time(g),
    paused: g.paused !== null,
    ...(g.brief ? { brief: true } : {}),
    void: g.void,
    received: g.answers.size,
    done: g.answers.has(a),
    can: !host && !(g.scoringVersion >= 6 && g.brief) && eligible(g, p),
    total: 0,
  }
  if (g.scoringVersion >= 6) {
    if (g.explain) out.explain = true
    if (g.example) out.example = g.example
    if (r.worth) out.worth = r.worth
    if (g.brief && !g.explain && r.q) out.readPrompt = r.q
    if (k === 'bible' && !g.brief && g.phase === 'play') {
      out.hints = r.clues.slice(0, stageOf(elapsed(g)) + 1)
      out.currentValue = clueValue(r.worth, out.hints.length - 1)
      if (t && g.locks.has(a)) out.lockedValue = g.locks.get(a).pts
    }
  }
  if (k === 'order') {
    Object.assign(out, orderState(g, id))
    if (host && r.voiced) out.orderAudio = true
  }
  if (r.scene) out.scene = r.scene
  if (k === 'board') {
    const next = g.plan[nextIndex(g)]?.kind
    out.nextChapter = next === 'relay' ? 'paint' : next
    if (r.midway) out.midway = true
  }
  if (k === 'scene' || k === 'board') out.round = ''
  if (host && r.scene === 'podium') {
    const roster = members(g)
    out.podium = winners(roster.map((p) => ({name: p.name, score: p.score, rank: rank(roster, p)})))
    if (g.scoringVersion >= 6) for (const [i, row] of out.podium.entries()) {
      row.at = 2 + i * 15 / out.podium.length
      row.looks = row.names.map(name => lookOf(roster.find(p => p.name === name)))
    }
  }
  const relay = k === 'paint' || k === 'guess'
  if (relay && t?.skipped) out.skipped = true
  if (relay && g.scoringVersion >= 5) {
    out.turns = turns(g)
    out.round = r.batch + 1 + '/' + out.turns
    const who = (i) => ({ name: g.players[i].name, look: lookOf(g.players[i]) })
    // The running order is public. The prompt and the drawings are not.
    if (host && !result)
      out.lineup = g.teams
        .filter((t) => !t.skipped)
        .map((t) => {
          const leg = due(g, t) ? relayLeg(g, t) : -1
          const actor = g.phase === 'play' ? rep(g, t) : undefined
          const line = t.line.slice()
          if (g.scoringVersion >= 12 && actor !== undefined) takeLeg(g, { line }, actor)
          return {
            id: t.id, leg, done: g.answers.has(t.id),
            line: line.map((i, j) => who(j === leg ? actor ?? t.artists?.[j] ?? i : t.artists?.[j] ?? i)),
            ...(g.scoringVersion >= 12 ? {
              stored: leg < 0,
              offline: leg >= 0 && !g.answers.has(t.id) && actor === undefined,
              bench: t.ids.filter(i => !line.includes(i)).map(who),
            } : {}),
          }
        })
    if (t && !t.skipped) {
      out.role = { leg: t.line.indexOf(id), last: t.line.length - 1 }
      if (!due(g, t)) out.stored = true
      else if (out.can && g.scoringVersion >= 12) out.role.leg = relayLeg(g, t)
    }
  }
  if (host) {
    if (g.phase === 'retry') {
      out.missing = missing(g).map(t => t.id)
      out.canShorten = canShorten(g)
    }
    out.total =
      k === 'draft'
        ? 1
        : group(g)
          ? g.teams.filter((t) => (relay ? due(g, t) : k !== 'offer' || t.canDraw)).length
          : k === 'port'
            ? g.initial.size
            : g.phase === 'play' && !['watch', 'intro', 'scene'].includes(k)
              ? members(g).filter((q) => !waiting(g, q)).length
              : 0
    // Who has answered, never what they chose.
    if (g.phase === 'play' && out.total && k !== 'draft' && r.puzzle?.theme !== 'join')
      out.crew = group(g)
        ? g.teams
            .filter((t) => (relay ? due(g, t) : k !== 'offer' || t.canDraw))
            .map((t) => ({ ...sender(g, t), done: g.answers.has(t.id) }))
        : members(g)
            .filter((q) => (k === 'port' ? g.initial.has(q.id) : !waiting(g, q)))
            .map((q) => ({ id: q.id, name: q.name, look: lookOf(q), done: g.answers.has(q.id), online: q.online }))
    if (k === 'rank' || k === 'teams')
      out.minority = Math.min(...['m', 'f'].map((v) => members(g).filter((p) => p.gender === v).length))
    // The projector announces a double so the host can wait and the room can watch.
    out.arming = g.teams.filter((t) => t.ids.some((i) => canArm(g, g.players[i]))).map((t) => t.id)
    out.doubled = g.teams.filter((t) => t.armed || g.used.get(t.id) === 'double').map((t) => t.id)
    out.online = active(g).length
    out.present = members(g).length
    out.remaining = remainingSeconds(g)
  }
  if (p) {
    if (waiting(g, p)) {
      const next = g.plan[g.pos + (p.waitThrough - g.seq) + 1]
      out.waiting = next?.scene === 'draft' || next?.kind === 'rank' ? 'draft' : 'round'
    }
    out.mine = { id, name: p.name, look: lookOf(p), score: r.scene === 'podium' ? p.base : p.score, team: p.team }
    if (r.puzzle?.theme === 'join' && !result) delete out.mine.id
    if (p.mission !== undefined)
      out.mine.mission =
        typeof p.mission === 'number'
          ? ['預言者 · ' + g.players[p.mission].name, 'Predict · ' + g.players[p.mission].name]
          : p.mission === 'observe'
            ? ['觀察者', 'Observer']
            : ['冒險者', 'Explorer']
    // Only the owner ever sees their own pact.
    if (p.pact !== undefined)
      out.mine.pact = typeof p.pact === 'number' ? { kind: 'trap', name: g.players[p.pact].name } : { kind: p.pact }
    if (r.clues && !(g.scoringVersion >= 6) && g.phase === 'play') {
      const all = online(g, t)
      out.clues = r.clues.filter((_, i) => all[i % all.length] === id)
    }
    if (t) {
      out.mine.cards = [...t.cards]
      if (group(g)) out.rep = g.players[rep(g, t)]?.name
      if (out.can && !out.done) out.allowed = abilities(g, t)
      out.used = g.used.get(a)
      if (out.used === 'clue') out.hint = r.hint
      if (out.used === 'ref') out.ref = r.citation ?? refs[r.ref]
      out.disabled = hiddenFor(g, t)
      if (canArm(g, p)) out.arm = true
      if (t.armed) out.armed = true
      if (t.gift) out.gift = t.gift
      if (out.used === 'peek' && g.phase === 'play')
        out.peek = r.options.map((_, i) => [...g.answers].filter(([id, v]) => id !== t.id && v === i).length)
    }
  }
  if (['board', 'rank', 'teams', 'draft', 'standings', 'end', 'reveal'].includes(k)) {
    out.players = members(g)
      .map((q) => ({
        id: q.id,
        name: q.name,
        score: q.score,
        online: q.online,
        team: q.team,
        rank: rank(members(g), q),
        look: lookOf(q),
        ...((['board', 'rank', 'standings'].includes(k) || (g.scoringVersion >= 6 && k === 'end')) && g.before?.[q.id] ? { was: g.before[q.id] } : {}),
        ...(k === 'reveal' || k === 'end' ? { base: q.base, delta: q.delta, bonus: q.bonus } : {}),
      }))
      .sort((a, b) => a.rank - b.rank)
    out.teams = g.teams.map((s) => ({
      id: s.id, score: s.score, ids: s.ids.slice(),
      ...(g.scoringVersion >= 12 ? { online: online(g, s).length } : {}),
    }))
    if (k === 'teams' && g.scoringVersion >= 12) {
      out.moved = r.moved
      const sizes = out.teams.map(t => t.online)
      out.uneven = Math.max(...sizes) - Math.min(...sizes) > 1
    }
  }
  if (k === 'mission' && p)
    out.targets = members(g)
      .filter((q) => q !== p)
      .map((q) => [q.id, q.name])
  if (k === 'pact') {
    out.top = topCount(members(g).length)
    if (p && !g.brief && out.can && !out.done)
      out.rivals = members(g).filter((q) => q !== p).map((q) => ({ id: q.id, name: q.name, look: lookOf(q) }))
    // The room learns how many of each were signed, never by whom.
    if (host && result) {
      const signed = members(g).map((q) => q.pact)
      out.signed = ['shield', 'boost'].map((x) => signed.filter((v) => v === x).length)
      out.signed.push(signed.length - out.signed[0] - out.signed[1])
    }
  }
  if (host && k === 'reveal' && g.traps) {
    out.traps = { ...g.traps }
    if (g.scoringVersion >= 5) out.noWagers = members(g).every(q => q.amount === 0)
  }
  if (k === 'draft') {
    out.team = r.pick.index
    if (r.consecutive) out.consecutive = true
    const total = out.players.length - g.teams.length
    out.round = (total - r.pick.free.length + 1) + '/' + total
    if (r.lastTeam === out.team) out.justJoined = g.teams[out.team].ids.at(-1)
    if (g.scoringVersion >= 12 && host && g.phase === 'play' && !g.brief) {
      const { host: hostPick, available, picker } = draftTurn(g)
      out.hostPick = hostPick
      if (hostPick) out.hostCandidates = available.length ? available : r.pick.ids.slice()
      else if (picker !== g.teams[out.team].ids[0]) out.deputy = g.players[picker].name
    }
    if (out.can && !g.brief) {
      // Only the acting captain needs the quota reason, never a roster of genders.
      const blocked = r.pick.free.find(id => !r.pick.ids.includes(id))
      if (blocked !== undefined) out.blockedGender = g.players[blocked].gender
      out.legal = g.scoringVersion >= 12 ? draftTurn(g).available : r.pick.ids.slice()
      out.free = r.pick.free.slice()
    }
  }
  if (k === 'cube') {
    if (host) out.heights = r.heights
    out.hide = r.hide
  }
  if (k === 'watch' && host) {
    out.grid = r.grid
    out.mode = r.mode
  }
  if (k === 'memory') {
    out.mode = r.mode
    if (r.mode === 0 || r.mode === 2) out.target = r.target
    if (host) out.grid = result ? r.grid : r.after
  }
  if (k === 'first' || k === 'port') {
    out.limits = g.limits
    out.pays = r.pays
    out.double = r.double
  }
  if (k === 'port') {
    out.initial = count(g.initial)
    if (p) out.original = g.initial.get(p.id)
    if (result) out.counts = count(g.answers)
  }
  if (r.q && !g.explain) {
    out.q = r.q
    if (k === 'side' && !g.brief && !result && !r.hideReference) out.reading = r.citation ?? refs[r.ref]
    out.unlock = g.plan[g.pos + 1]?.kind === 'offer'
    if (result && out.unlock) out.qualified = g.teams.filter((t) => t.canDraw).length
    if (k !== 'art' || current(g) || result || g.locks.has(a)) out.options = r.options
    if (result) {
      out.ref = r.citation ?? refs[r.ref]
      out.why = r.why
      out.source = r.source
      out.verse = r.ref
    }
  }
  if (k === 'art') {
    if (!g.explain && (host || result)) out.art = r.id
    if (g.plan[nextIndex(g)]?.kind !== 'art') out.lastArt = true
    // Rounding happens once on the cumulative score, so the same tier can pay different teams differently.
    if (g.scoringVersion >= 5 && t && g.phase === 'play' && !g.brief) {
      const earned = chapter(g, k, a)
      out.artGains = range(8).map(level => roundScore(chapter(g, k, a, r.worth ? sceneValue(r.worth, level) : 100 - level * 10) - earned))
    }
    if (result && r.author) out.author = r.author
    if (g.locks.has(a)) {
      const lock = g.locks.get(a)
      out.pts = lock.pts
      out.answerLeft = Math.max(0, 5000 + lock.at - elapsed(g))
    }
  }
  if (k === 'offer' && t && g.phase === 'play') out.offer = t.offer
  if (k === 'paint') {
    out.leg = r.leg
    if (out.can && !out.done && g.phase === 'play' && !out.paused) {
      // A reserve who sees a drawing prompt must not become the guesser after a crash.
      if (g.scoringVersion >= 12) {
        const takeover = t.line[r.leg] !== id
        if (takeover) takeLeg(g, t, id)
        if (r.leg && !g.viewUntil.has(id)) g.viewUntil.set(id, 6000 + (takeover ? elapsed(g) : 0))
        if (!t.substitutes.has(id)) {
          t.substitutes.set(id, r.leg)
          saveReserve?.()
        }
        out.role = { leg: r.leg, last: t.line.length - 1 }
      } else if (!t.substitutes.has(id)) {
        t.substitutes.set(id, r.leg)
        if (!t.line.includes(id)) saveReserve?.()
      }
      if (!r.leg) out.prompt = t.word.slice(0, 2)
      else {
        out.viewUntil = g.viewUntil?.get(id) ?? (out.used === 'replay' ? 9000 : 6000)
        if (elapsed(g) < out.viewUntil) out.image = t.images.at(-1)
      }
    }
  }
  if (k === 'guess') {
    if (out.can && !out.done && g.phase === 'play' && !out.paused) {
      out.image = t.images.at(-1)
      if (r.worth) out.letters = t.word.slice(0, 2).map(s => [...s.replace(/\s/g, '')].length)
      else out.options = t.options
    }
    if (result && host)
      out.chains = g.teams.map((t) => ({
        skipped: t.skipped,
        images: t.images,
        word: t.word,
        guess: r.worth ? (g.answers.has(t.id) ? Array(2).fill(g.answers.get(t.id)) : null) : t.options[g.answers.get(t.id)],
        correct: r.worth ? matches(t.word, g.answers.get(t.id)) : t.options[g.answers.get(t.id)] === t.word,
        by: (t.artists ?? []).map((i) => ({ name: g.players[i]?.name, look: lookOf(g.players[i]) })),
        points: g.awarded?.[t.id] ?? g.gains[t.id],
      }))
    if (result && t) out.word = t.word.slice(0, 2)
  }
  if (k === 'stake' && p) out.stakes = stakeOptions(g, p)
  if (result && points[k]) {
    out.key = r.key
    if (host) {
      out.gains = g.gains
      const shown = (q) => ({ id: q.id, name: q.name, look: lookOf(q) })
      if (['bible', 'art', 'mix'].includes(k))
        out.sides = g.teams.map((t) => ({
          ...sender(g, t), value: g.answers.get(t.id), right: right(g, t.id), points: g.awarded?.[t.id] ?? g.gains[t.id],
          ...(k === 'art' && g.scoringVersion === 5 ? { raw: g.gains[t.id] } : {}),
        }))
      if (['side', 'cube', 'memory'].includes(k)) out.solved = members(g).filter((q) => g.gains[q.id] > 0).map(shown)
      // Picks stay anonymous while people bargain. The settled round shows who ended up where.
      if (k === 'port') out.zones = range(5).map((i) => members(g).filter((q) => g.answers.get(q.id) === i).map(shown))
      if (r.options)
        out.distribution = r.options.map((_, i) => [...g.answers.values()].filter((v) => v === i).length)
    } else {
      out.gain = out.waiting ? undefined : g.gains[a]
      out.awarded = g.awarded?.[a] ?? out.gain
      if (g.scoringVersion >= 12 && out.gain != null) {
        const roster = members(g)
        const before = q => roundScore(q.score - (g.awarded?.[actor(g, q)] ?? 0))
        out.place = rank(roster, p)
        out.movement = 1 + roster.filter(q => before(q) > before(p)).length - out.place
      }
      if (g.scoringVersion >= 10 && out.gain > 0) {
        out.answerRank = 1 + g.gains.filter((v, i) => v > out.gain &&
          (k !== 'port' || g.answers.get(i) === g.answers.get(a))).length
        const count = g.gains.filter((v, i) => v > 0 &&
          (k !== 'port' || g.answers.get(i) === g.answers.get(a))).length
        out.speedPercent = roundScore(100 - 15 * (out.answerRank - 1) / Math.max(1, count - 1))
      }
      out.value = g.answers.get(a)
      out.correct = k === 'guess' && r.worth ? matches(t.word, out.value) : right(g, a)
    }
  }
  if (g.brief && ['side', 'cube', 'bible', 'art'].includes(k)) {
    // The rules come first. Nothing about the actual question leaves the host yet.
    if (k === 'cube') out.masked = g.plan.some((x) => x.kind === k && x.hide && !x.void)
    for (const key of ['q', 'options', 'clues', 'heights', 'hide', 'art', 'unlock', 'allowed']) delete out[key]
  }
  if (p?.pact !== undefined && k === 'reveal') {
    out.wager = {
      amount: p.amount, mult: p.mult, delta: p.delta,
      sprung: p.sprung, trapped: p.trapped,
    }
  }
  if (k === 'end' && p)
    out.final = {
      personal: p.personal,
      team: t.score,
      amount: p.amount,
      mult: p.mult,
      delta: p.delta,
      bonus: p.bonus,
      sprung: p.sprung,
      trapped: p.trapped,
      mission: p.mission,
      rank: rank(members(g), p),
      chapters: Object.keys(cap)
        .filter((k) => g.plan.some((r) => r.kind === k && !r.void))
        .sort((a, b) => g.plan.findIndex((r) => r.kind === a) - g.plan.findIndex((r) => r.kind === b))
        .map((k) => [k, chapter(g, k, teamKinds.includes(k) ? p.team : p.id), cap[k]]),
    }
  return out
}
