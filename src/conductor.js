import clips from './audio/zh.json' with { type: 'json' }
import { announcement, cubeTotal, fallbackLine } from './commentary.js'

// The projector alone runs the show. Only published stage changes travel to phones.
export function timeline(s, round, page, count) {
  if (!(s.scoringVersion >= 6) || s.phase === 'end' || (s.phase === 'play' && !s.brief)) return
  const mode = s.explain ? 'explain' : s.brief ? 'read' : s.phase
  const key = [s.seq, mode, page].join(':')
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
  if (!s.void && page === 0) add(announcement(round, mode), s.options && s.phase === 'result' ? 1.2 : .2)
  if (mode === 'result') {
    if (s.kind === 'rank') ms = action === 'next' ? 15000 : 6000
    if (s.kind === 'teams') ms = Math.max(ms, 15000)
    if (s.kind === 'guess') ms = Math.max(ms, 7000)
    if (s.kind === 'cube' && !s.void) add(cubeTotal(round.key), 1.6 + Math.max(...round.heights))
  }
  return { key, action, ms, voice }
}
