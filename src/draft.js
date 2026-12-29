import { shuffle } from './game.js'
export const teamName = (i) => String.fromCharCode(65 + i)
export function sizes(n) {
  if (n < 8) return [1]
  return Array.from({ length: Math.floor(n / 4) }, (_, i) => i + 1)
    .filter((k) => n <= 6 * k)
    .sort((a, b) => Math.abs(n / a - 5) - Math.abs(n / b - 5))
}
// Each team may still end up with either allowed size. Reserve scarce seats globally.
export function feasible(n, men, counts) {
  const k = counts.length
  const ranges = (x) => [...new Set([Math.floor(x / k), Math.ceil(x / k)])]
  const totals = ranges(n),
    stride = n + 1
  const options = ranges(men)
    .flatMap((m) => ranges(n - men).map((f) => [m, f]))
    .filter(([m, f]) => totals.includes(m + f))
  let states = new Set([0])
  for (const [boys, girls] of counts) {
    const next = new Set()
    for (const [m, f] of options)
      if (m >= boys && f >= girls) {
        for (const state of states)
          if ((state % stride) + f <= n - men && Math.floor(state / stride) + m <= men)
            next.add(state + m * stride + f)
      }
    states = next
  }
  return states.has(men * stride + n - men)
}
export function captains(g, k) {
  // Count distinct non-void chapters, including wrong answers.
  const priority = g.players.map((p) => {
    const played = g.history.filter((h) => h.answered.includes(p.id))
    return Math.min(2, new Set(played.map((h) => h.kind)).size)
  })
  const pool = shuffle(g.players.filter((p) => !p.left))
    .sort((a, b) => priority[b.id] - priority[a.id] || a.score - b.score)
  if (!sizes(pool.length).includes(k)) throw Error('隊數不適用')
  for (const p of pool) p.team = -1
  g.teams = pool.slice(0, k).map((p, i) => ({ id: i, ids: [], score: 0, cards: [] }))
  g.turn = 0
  pool.slice(0, k === 1 ? pool.length : k).forEach((p, j) => assign(g, p.id, k === 1 ? 0 : j))
}
export function assign(g, id, index) {
  g.teams[index].ids.push(id)
  g.players[id].team = index
}
export function turn(g) {
  const pool = g.players.filter((p) => !p.left),
    men = pool.filter((p) => p.gender === 'm').length
  const free = pool.filter((p) => p.team === -1)
  if (!free.length) return null
  const counts = g.teams.map((t) => {
    const m = t.ids.filter((id) => g.players[id].gender === 'm').length
    return [m, t.ids.length - m]
  })
  const k = counts.length
  for (let skip = 0; skip < 2 * k; skip++) {
    const pos = g.turn % (2 * k),
      i = pos < k ? pos : 2 * k - pos - 1
    const legal = ['m', 'f'].filter((gender, j) => {
      counts[i][j]++
      const ok = feasible(pool.length, men, counts)
      counts[i][j]--
      return ok
    })
    const ids = free.filter((p) => legal.includes(p.gender)).map((p) => p.id)
    if (ids.length) return { index: i, ids, free: free.map((p) => p.id) }
    g.turn++
  }
  throw Error('選秀無可行組合')
}
