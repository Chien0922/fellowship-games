// Host only. Collect counters here instead of exporting a saved room or message payloads.
import { roundPoints, screen, time } from './engine.js'

const teamSizes = g => g.teams.map(t => t.ids.filter(i => g.players[i].online).length)
export function sessionLog(saved) {
  const data = saved ?? { stages: [], events: [], media: [] }
  const online = new Map()
  function note(g, event, id, ms) {
    if (!g || !Number.isInteger(id)) return
    data.events.push({ ms, seq: g.seq, event, player: id })
  }
  function presence(g, p, ms) {
    if (!g || p.left) return
    if (online.has(p.id) && online.get(p.id) !== p.online)
      note(g, p.online ? 'returned' : 'offline', p.id, ms)
    online.set(p.id, p.online)
  }
  function progress(page, deltaMs) {
    const row = data.stages.at(-1)
    if (!row) return
    row.pagesMs ??= []
    row.pagesMs[page] = (row.pagesMs[page] ?? 0) + deltaMs
    row.presentationMs = Math.round(row.pagesMs.reduce((total, ms) => total + ms, 0))
  }
  function sample(g, ms) {
    for (const p of g.players) presence(g, p, ms)
    const phase = g.example ? 'demo' + g.example : g.explain ? 'rules' : g.brief ? 'reading' : g.phase
    let row = data.stages.at(-1)
    if (!row || row.seq !== g.seq || row.phase !== phase) {
      if (row) row.endMs = ms
      row = { seq:g.seq, kind:g.r.kind, phase, startMs:ms, teamOnline: teamSizes(g) }
      data.stages.push(row)
    }
    if (phase === 'play') {
      row.expected = screen(g).total
      row.received = g.answers.size
      if (g.r.kind === 'port') row.retained = [...g.initial.keys()].filter(id => !g.answers.has(id)).length
      row.playedMs = Math.round(g.duration - time(g))
      if (g.r.kind === 'order') row.correct = [...g.answers.values()].filter(a => a.every((v,i)=>v===g.r.key[i])).length
    }
    if (phase === 'result' && !g.void && g.history.at(-1)?.seq === g.seq) {
      row.scored = g.gains.filter(n => n > 0).length
      row.awards = [...g.awarded]
    }
    if (g.r.kind === 'paint' || g.r.kind === 'guess') {
      row.batch = g.r.batch + 1
      row.leg = g.r.leg + 1
      row.skipped = g.teams.filter(t=>t.skipped).map(t=>t.id)
    }
    if (g.void) row.cancelled = true
  }
  function media(ms, images, audio, failures) {
    const prev = data.media.at(-1)
    if (!prev || prev.images !== images || prev.audio !== audio || prev.failures !== failures)
      data.media.push({ms, images, audio, failures})
  }
  function report(g, ms) {
    sample(g, ms)
    const scores = g.players.filter(p => !p.left).map(p => ({
      player: p.id, team: p.team, personal: p.personal ?? 0, total: p.score, online:p.online,
    }))
    const points = roundPoints(g)
    const rounds = g.history.map((h,i) => {
      const row = data.stages.find(s => s.seq === h.seq && s.phase === 'play')
      const skipped = !row && h.kind === 'guess' && g.scoringVersion >= 12 &&
        data.stages.some(s => s.seq === h.seq && s.skipped?.length === g.teams.length)
      const correct = h.gains.filter(n=>n>0).length
      return { seq:h.seq, kind:h.kind, expected:row?.expected, received:row?.received, correct,
        effective:row && row.received + (row.retained ?? 0),
        ...(h.kind === 'port' && { retained:row?.retained }),
        ...(skipped && { skipped:true, expected:0, received:0, effective:0 }),
        rate:row?.expected ? correct / row.expected : null, points:points[i] }
    })
    return { version:g.scoringVersion, elapsedMs:ms, scores, teamScores:g.teams.map(t=>t.score),
      rounds, stages:data.stages, events:data.events, media:data.media }
  }
  return { data, note, presence, progress, sample, media, report }
}
export function downloadRecap(report) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)], {type:'application/json'}))
  a.download = '天選之夜-匿名戰報.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
