import { lengths } from './story.js'
import { time } from './engine.js'

// Host snapshot. Each coordinate fits in one UTF-16 code unit.
function compact(image) {
  return image.map((line) => String.fromCharCode(...line.flat().map((n) => n + 256)))
}
function expand(image) {
  return image.map((line) =>
    Array.from({ length: line.length / 2 }, (_, i) => [
      line.charCodeAt(i * 2) - 256,
      line.charCodeAt(i * 2 + 1) - 256,
    ]),
  )
}
function convertDrawings(g, convert) {
  const teams = g.teams.map((t) => (t.images ? { ...t, images: t.images.map(convert) } : t))
  const answers = g.r.kind === 'paint' ? new Map([...g.answers].map(([k, v]) => [k, convert(v)])) : g.answers
  return { ...g, teams, answers }
}
export function encodeRoom({ game, players, seats, ...room }) {
  let saved
  if (game) {
    const { clock, players: roster, deadline, ...data } = convertDrawings(game, compact)
    // Draft picks and the team summary are generated outside the plan.
    if (game.r === game.plan[game.pos]) delete data.r
    saved = { ...data, left: time(game) }
  }
  return JSON.stringify(
    { ...room, v: 1, players, seats: players.map((p) => seats.get(p)), game: saved },
    (_, v) => (v instanceof Map ? { entriesOfMap: [...v] } : v),
  )
}
export function decodeRoom(raw, clock = () => performance.now()) {
  const room = JSON.parse(raw, (_, v) => (Array.isArray(v?.entriesOfMap) ? new Map(v.entriesOfMap) : v))
  if (
    room?.v !== 1 ||
    !/^[A-Z2-9]{6}$/.test(room.code) ||
    typeof room.token !== 'string' ||
    !Array.isArray(room.players) ||
    room.players.length > 40 ||
    !Array.isArray(room.seats) ||
    room.players.length !== room.seats.length ||
    !room.seats.every((s) => typeof s === 'string' && s.length > 0) ||
    !Array.isArray(room.extra) ||
    !Number.isSafeInteger(room.revision)
  )
    throw Error('Invalid room')
  for (const p of room.players) p.online = false
  if (room.game) {
    let { left, ...data } = room.game
    if (
      !Number.isFinite(left) ||
      left < 0 ||
      !data.plan?.[data.pos] ||
      !(data.answers instanceof Map) ||
      !(data.receipts instanceof Map)
    )
      throw Error('Invalid round')
    data.r ??= data.plan[data.pos]
    // Keep the elapsed position on the new soundtrack when resuming a pre-cut prologue.
    if (!(data.scoringVersion >= 6) && data.r.scene === 'intro' && data.r.seconds !== lengths.intro) {
      const elapsed = data.duration - left
      data.plan[data.pos].seconds = data.r.seconds = lengths.intro
      data.duration = lengths.intro * 1000
      left = Math.max(0, data.duration - elapsed)
    }
    // Before v0.8, only receipts distinguish a wrong answer from an absent player.
    // Solo submissions fit in the short [seq,type,value] receipt format.
    if (!data.teams.length && data.history.some((h) => !h.answered)) {
      const sent = new Set()
      for (const [key, receipt] of data.receipts) {
        const seq = /^\[(\d+),"submit",/.exec(receipt.payload)?.[1]
        if (seq && receipt.reason === null) sent.add(key.split(':')[0] + ':' + seq)
      }
      for (const h of data.history) {
        h.answered ??= h.gains.flatMap((points, id) => {
          const submitted = sent.has(id + ':' + h.seq) || (h.kind === 'port' && sent.has(id + ':' + (h.seq - 1)))
          return points > 0 || submitted ? [id] : []
        })
      }
    }
    // Earlier releases refunded the cards but kept the effects on the voided round.
    if (data.void) data.used.clear()
    // Guess scoring compares the bilingual option by reference.
    for (const t of data.teams) if (t.word && t.options) t.word = t.options.find((pair) => pair[0] === t.word[0])
    const game = convertDrawings(data, expand)
    Object.assign(game, { players: room.players, clock, deadline: clock() + left })
    if (game.phase === 'play') game.paused = left
    room.game = game
  }
  return room
}
