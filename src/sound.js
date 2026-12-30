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
  function play(name, offset, length, gain, delay = 0) {
    const audio = buffers.get(name)
    if (muted || !audio || ctx.state !== 'running' || offset >= audio.duration) return
    const source = ctx.createBufferSource()
    source.buffer = audio
    const volume = ctx.createGain()
    volume.gain.value = gain
    source.connect(volume).connect(ctx.destination)
    source.onended = () => active.delete(source)
    source.start(ctx.currentTime + delay, offset, length)
    active.add(source)
    return source
  }
  function start() {
    if (!track && state?.scene && !state.paused && state.phase === 'play') {
      const offset = Math.max(0, elapsed())
      track = play(state.scene, offset, lengths[state.scene], 1)
    }
  }
  function cue(name, delay = 0) {
    play('cues', ...cues[name], delay)
  }
  // Small interface sounds are synthesised, so they add nothing to download.
  function tone(freq, delay = 0, length = 0.16, gain = 0.09, type = 'sine') {
    if (muted || ctx?.state !== 'running') return
    const at = ctx.currentTime + delay
    const osc = ctx.createOscillator(), volume = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    volume.gain.setValueAtTime(0.0001, at)
    volume.gain.exponentialRampToValueAtTime(gain, at + 0.015)
    volume.gain.exponentialRampToValueAtTime(0.0001, at + length)
    osc.connect(volume).connect(ctx.destination)
    active.add(osc)
    osc.onended = () => active.delete(osc)
    osc.start(at)
    osc.stop(at + length + 0.02)
  }
  let lastTone = -Infinity
  function sent() {
    if (performance.now() - lastTone < 90) return
    lastTone = performance.now()
    tone(880, 0, 0.09, 0.05, 'triangle')
  }
  function joined() {
    tone(523, 0, 0.14, 0.08)
    tone(784, 0.09, 0.2, 0.08)
  }
  function sync(s) {
    // Opening a briefing for choices is its own moment, so the card cue plays then.
    const key = s.seq + ':' + s.phase + (s.brief ? ':brief' : '')
    if (moment !== key || s.paused) stop()
    if (moment && moment !== key && !s.paused) {
      if (!muted && ctx?.state === 'running') {
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
        // A sheet of paper sweeping past: filtered noise that rises, then falls away.
        const paper = (delay, length, gain, from, to) => {
          const at = ctx.currentTime + delay
          const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate)
          const data = noise.getChannelData(0)
          for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (Math.random() < .12 ? 1 : .45)
          const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), volume = ctx.createGain()
          source.buffer = noise
          filter.type = 'bandpass'
          filter.Q.value = .8
          filter.frequency.setValueAtTime(from, at)
          filter.frequency.exponentialRampToValueAtTime(to, at + length)
          volume.gain.setValueAtTime(.0001, at)
          volume.gain.exponentialRampToValueAtTime(gain, at + length * .35)
          volume.gain.exponentialRampToValueAtTime(.0001, at + length)
          source.connect(filter).connect(volume).connect(ctx.destination)
          active.add(source)
          source.onended = () => active.delete(source)
          source.start(at)
        }
        if (s.phase === 'result' && !s.scene) {
          const at = !calm && !s.void && s.options && s.kind !== 'art' ? 1.1 : 0
          if (s.void) {
            tone(294, 0, .16, .05, 'triangle')
            tone(220, .13, .24, .05, 'triangle')
          } else {
            // Glass chimes, then a flutter as the paper falls.
            ;[659, 880, 1109, 1319].forEach((f, i) => {
              tone(f, at + i * .075, .5, .04)
              tone(f * 2.01, at + i * .075, .28, .012)
            })
            for (let i = 0; i < 4; i++) paper(at + .3 + i * .12, .11, .022, 3800, 2400)
          }
        } else if (s.scene) paper(0, .7, .035, 500, 2200)
        else {
          paper(0, .55, .06, 600, 3600)
          paper(.3, .3, .03, 3200, 900)
          if (s.brief) {
            tone(523, .3, .1, .045, 'triangle')
            tone(659, .42, .16, .045, 'triangle')
          } else if (s.kind === 'stake') {
            tone(147, .25, .3, .07, 'triangle')
            tone(147, .6, .35, .07, 'triangle')
          }
        }
      }
      const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
      if (s.kind === 'intro' && s.phase === 'result' && s.scoringVersion >= 5) cue('card')
      if (s.phase === 'play' && !s.brief && state?.brief && state.seq === s.seq) {
        tone(370, 0, .12, .055, 'triangle')
        tone(740, .08, .22, .06)
      }
      if (
        s.phase === 'result' &&
        ['cube', 'side', 'memory', 'port', 'bible', 'art', 'guess', 'mix'].includes(s.kind)
      )
        cue(s.void ? 'lock' : 'answer', motion && !s.void && s.options && s.kind !== 'art' ? 1.1 : 0)
      if (s.kind === 'offer' && s.phase === 'play') cue('card')
      if (s.kind === 'draft' || s.kind === 'teams') cue('lock')
      // The scoreboard slides for about a second, then lands.
      if (s.kind === 'board') [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5 + i * 0.2, 0.32, 0.07, 'triangle'))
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
      if (state.scene === 'intro') {
        const beat = [12.2, 15.9, 19.5].findIndex(at => t >= at && t < at + .3)
        if (beat >= 0 && lastSecond !== beat) {
          lastSecond = beat
          tone(960, 0, .22, .028)
          tone(1920, .025, .26, .012)
        }
      }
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
  return { bind, sync, tick, picked, sent, joined, stop, unlock }
}
