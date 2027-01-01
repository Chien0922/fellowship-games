import { examples, exampleCount } from './examples.js'
import { clueStep } from './party.js'
import clips from './audio/zh.json' with { type: 'json' }
import { announcement, cubeTotal, fallbackLine } from './commentary.js'

export const readAloud = ['cube','side','first','port','bible','art','paint','guess']
export const scorePages = n => Math.ceil(n / 10)

// The projector alone runs the show. Only published stage changes travel to phones.
export function timeline(s, round, page, count) {
  if (!(s.scoringVersion >= 6) || s.phase === 'end' || (s.phase === 'play' && !s.brief)) return
  if (s.scoringVersion >= 12 && s.phase === 'retry') return
  const mode = s.explain ? 'explain' : s.brief ? 'read' : s.phase
  const key = [s.seq, mode, page, s.example].join(':')
  const action = s.brief ? 'open' : s.phase === 'sealed' ? 'reveal' : s.phase === 'retry' ? 'skip'
    : page + 1 < count ? 'more' : 'next'
  const voice = []
  let ms = { sealed: 1800, retry: 9000, explain: 6500, read: 2600, result: 5000 }[mode]
  function add(text, delay) {
    if (!text) return
    const clip = clips[text] ?? clips[fallbackLine(mode === 'result')]
    // The private pack only exists on the host. Its text must never go to a network TTS.
    voice.push({ clip, delay, ...(round.source && !clips[text] ? { localText:text } : {}) })
    ms = Math.max(ms, (delay + clip[2]) * 1000 + 1000)
  }
  if (s.kind === 'order') {
    ms = { explain: 10000, sealed: 1000, result: 7000 }[mode]
    add(announcement(round, mode), mode === 'result' ? .55 : .2)
    return { key, action, ms: Math.ceil(ms), voice }
  }
  if (s.example) {
    ms = ['bible','art'].includes(s.kind) ? clueStep : 6000
    add(examples[s.kind][s.example - 1][0], .2)
  } else if (!s.void && page === 0) add(announcement(round, mode, s.scoringVersion), s.options && s.phase === 'result' ? 1.2 : .2)
  if (mode === 'result') {
    if (s.kind === 'rank') ms = action === 'next' ? 15000 : 6000
    if (s.kind === 'teams') ms = Math.max(ms, s.scoringVersion >= 7 && s.teams.length > 1 ? 75000 : 15000)
    if (s.kind === 'guess') ms = Math.max(ms, 7000)
    if (s.kind === 'cube' && !s.void) {
      const layers = Math.max(...round.heights)
      add(cubeTotal(round.key), 1.6 + layers)
      if (s.scoringVersion >= 12) ms = Math.max(ms, 4200 + (layers - 1) * 1000)
    }
  }
  return { key, action, ms, voice }
}

// Reuse the projector's real clip lengths and page timers. The game clock
// already accounts for answering, drafting, the opening and the podium.
export function presentationSeconds(g, future, players, teams, page, briefed) {
  const seen = new Set(g.plan.slice(0, g.pos).map(r => r.kind))
  const rounds = [g.r, ...future]
  if (!g.teams.length && teams.length > 1) rounds.push({ kind: 'draft' })
  if (!g.teams.length || g.r.kind === 'draft') rounds.push({ kind: 'teams' })
  let ms = 0
  for (const r of rounds) {
    const { kind } = r
    if (kind === 'scene' || kind === 'end') continue
    const now = r === g.r
    function add(phase, count = 1, example) {
      const brief = phase === 'explain' || phase === 'read'
      const state = { scoringVersion: g.scoringVersion, kind, teams, example, options: r.options,
        phase: brief ? 'play' : phase, brief, explain: phase === 'explain', void: r.void }
      for (let i = now && phase === 'result' ? page : 0; i < count; i++)
        ms += timeline(state, r, i, count).ms
    }
    if (now ? g.explain : kind === 'draft' || (briefed.includes(kind) && !seen.has(kind))) {
      if (!now || !g.example) add('explain')
      const steps = exampleCount(kind, g.scoringVersion)
      for (let i = (now && g.example) || 1; i <= steps; i++) add('explain', 1, i)
    }
    seen.add(kind)
    if (readAloud.includes(kind) && (!now || g.brief)) add('read')
    if (now && g.phase === 'retry' && !(g.scoringVersion >= 12)) add('retry')
    if (['draft','paint','first'].includes(kind)) continue
    if (r.seconds && kind !== 'intro' && (!now || g.phase !== 'result')) add('sealed')
    const count = kind === 'guess' ? teams.length : ['rank','board'].includes(kind) ? scorePages(players) : 1
    add('result', count)
  }
  return ms / 1000
}
