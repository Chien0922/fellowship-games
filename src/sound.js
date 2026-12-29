import { lengths } from './story.js'

// Each cue is [offset, length, gain] in the original studio effects track.
const cues = {
  tick: [0, 0.19, 0.55],
  lock: [1.94, 0.35, 0.65],
  card: [6.96, 1.06, 0.75],
  answer: [9.94, 1.44, 0.6],
  medal: [12.92, 1.75, 0.82],
}

// Only created after a host gesture. The room clock drives both sound and picture.
export function soundDesk(muted, elapsed) {
  let ctx,
    failed = false,
    state,
    track,
    moment,
    lastSecond,
    lastPick = -Infinity
  const buffers = new Map()
  const active = new Set()
  function label() {
    const b = document.querySelector('#sound')
    if (!b) return
    const unavailable = failed && !ctx
    b.setAttribute('aria-pressed', String(!muted && !unavailable))
    b.textContent = unavailable ? '無法播放聲音' : muted ? '聲音 關' : failed ? '聲音 開 ⚠' : '聲音 開'
    // The label sits inside the options menu, so flag trouble on the button that opens it.
    document.querySelector('#options')?.toggleAttribute('data-alert', failed && !muted)
    b.title = (failed ? '部分聲音無法播放。' : '') + (muted ? '開啟投影聲音 · Unmute' : '關閉投影聲音 · Mute')
  }
  function warn(error) {
    console.warn('Host audio:', error.name)
    failed = true
    label()
  }
  async function load(name) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 20000)
    try {
      // Pages may still cache the previous performance under the same audio URL.
      const r = await fetch('./audio/' + name + '.mp3', { signal: ctrl.signal, cache: 'no-cache' })
      if (!r.ok) throw Error('Audio unavailable')
      buffers.set(name, await ctx.decodeAudioData(await r.arrayBuffer()))
      if (name === state?.scene) start()
    } catch (e) {
      warn(e)
    } finally {
      clearTimeout(timer)
    }
  }
  function unlock() {
    if (muted || (failed && !ctx)) return
    try {
      if (!ctx) {
        ctx = new AudioContext()
        for (const name of [...Object.keys(lengths), 'cues']) load(name)
        ctx.onstatechange = () => {
          if (ctx.state === 'running') start()
          else stop()
        }
      }
      if (ctx.state !== 'running') ctx.resume().then(start).catch(warn)
    } catch (e) {
      warn(e)
    }
  }
  function stop() {
    for (const source of active) source.stop()
    active.clear()
    track = null
  }
  function play(name, offset, length, gain) {
    const audio = buffers.get(name)
    if (muted || !audio || ctx.state !== 'running' || offset >= audio.duration) return
    const source = ctx.createBufferSource()
    source.buffer = audio
    const volume = ctx.createGain()
    volume.gain.value = gain
    source.connect(volume).connect(ctx.destination)
    source.onended = () => active.delete(source)
    source.start(0, offset, length)
    active.add(source)
    return source
  }
  function start() {
    if (!track && state?.scene && !state.paused && state.phase === 'play') {
      const offset = Math.max(0, elapsed())
      track = play(state.scene, offset, lengths[state.scene], 1)
    }
  }
  function cue(name) {
    play('cues', ...cues[name])
  }
  function sync(s) {
    // Opening a briefing for choices is its own moment, so the card cue plays then.
    const key = s.seq + ':' + s.phase + (s.brief ? ':brief' : '')
    if (moment !== key || s.paused) stop()
    if (moment && moment !== key && !s.paused) {
      if (
        s.phase === 'result' &&
        ['cube', 'side', 'memory', 'port', 'bible', 'art', 'guess', 'mix'].includes(s.kind)
      )
        cue(s.void ? 'lock' : 'answer')
      if (s.kind === 'offer' && s.phase === 'play') cue('card')
      if (s.kind === 'draft' || s.kind === 'teams') cue('lock')
    }
    if (key !== moment) lastSecond = null
    moment = key
    state = s
    start()
  }
  function tick(left) {
    if (state?.phase !== 'play' || state.paused) return
    if (state.scene) {
      const t = elapsed()
      for (const row of state.podium || []) {
        if (t >= row.at && t < row.at + 0.35 && lastSecond !== row.rank) {
          lastSecond = row.rank
          cue('medal')
        }
      }
    } else if (state.total > 0) {
      const sec = Math.ceil(left / 1000)
      if (sec > 0 && sec <= 3 && sec !== lastSecond) {
        lastSecond = sec
        cue(sec === 1 ? 'lock' : 'tick')
      }
    }
  }
  function picked() {
    if (performance.now() - lastPick < 500) return
    lastPick = performance.now()
    cue('card')
  }
  function bind(save) {
    label()
    document.querySelector('#sound').onclick = () => {
      muted = !muted
      save(muted)
      if (muted) stop()
      else {
        unlock()
        start()
      }
      label()
    }
  }
  unlock()
  return { bind, sync, tick, picked, stop, unlock }
}
