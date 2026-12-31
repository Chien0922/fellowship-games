import clips from './audio/zh.json' with { type: 'json' }
import { orderBeats, orderVoice } from './order.js'
import { greetings } from './commentary.js'
import { cubeMaskAt } from './engine.js'
import { lengths, turns } from './story.js'

// Each cue is [offset, length, gain] in the original studio effects track.
const cues = {
  tick: [0, 0.19, 0.55],
  lock: [1.94, 0.35, 0.65],
  card: [6.96, 1.06, 0.75],
  answer: [9.94, 1.44, 0.6],
  medal: [12.92, 1.75, 0.82],
}

// Match integrated loudness near -21 LUFS without re-encoding the narration.
const sceneDb = { intro: 0, solo: -0.2, draft: -2.2, team: -2.1, final: -0.6, podium: -0.4 }

export const musicNames = ['lobby', 'opening', 'puzzle', 'risk', 'sketch', 'rank', 'award']
function soundtrack(s) {
  if (s?.kind === 'order' && !s.orderAudio) return
  if (s?.phase === 'lobby') return 'lobby'
  if (!(s?.scoringVersion >= 8) || (s.paused && !s.brief) || s.phase === 'end') return
  if (s.scene === 'podium') return 'award'
  if (s.scene === 'intro' && s.phase === 'play') return 'opening'
  if (['rank', 'board'].includes(s.kind)) return 'rank'
  if (['paint', 'guess'].includes(s.kind)) return 'sketch'
  if (['side', 'first', 'port', 'draft'].includes(s.kind)) return 'risk'
  return 'puzzle'
}

// Only created after a host gesture. The room clock drives both sound and picture.
export function soundDesk(muted, elapsed, embedded, queue) {
  let ctx,
    failed = false,
    state,
    track,
    moment,
    lastSecond,
    lastPick = -Infinity
  // Keep the music independent from the one-shot effects cleared on every slide.
  let bus, bed, suspended = false
  function duck(delay = 0, duration = 0) {
    const at = ctx.currentTime + delay
    bus.gain.setTargetAtTime(.2, at, .035)
    if (duration) bus.gain.setTargetAtTime(1, at + duration, .23)
  }
  function restoreVolume() {
    if (!bus) return
    bus.gain.cancelScheduledValues(ctx.currentTime)
    bus.gain.setTargetAtTime(1, ctx.currentTime, .16)
  }
  function music() {
    const name = !muted && !suspended && ctx?.state === 'running' && soundtrack(state)
    if (name && bed?.name === name) return
    if (bed) {
      bed.volume.gain.setTargetAtTime(0, ctx.currentTime, .04)
      bed.source.stop(ctx.currentTime + .2)
      bed = null
    }
    if (!name) return
    const buffer = buffers.get('music-' + name)
    if (!buffer) return
    const source = ctx.createBufferSource(), volume = ctx.createGain()
    source.buffer = buffer
    source.loop = !['opening', 'award'].includes(name)
    const offset = source.loop ? 0 : Math.max(0, elapsed())
    if (offset >= buffer.duration) return
    volume.gain.value = 0
    volume.gain.setTargetAtTime(source.loop ? .55 : .84, ctx.currentTime, .09)
    source.connect(volume).connect(bus)
    source.start(0, offset)
    bed = { name, source, volume }
  }
  const buffers = new Map()
  const active = new Set()
  const pending = new Map()
  let spoken = false, localSpeech
  function cancelLocal() {
    if (localSpeech) {
      localSpeech.onend = localSpeech.onerror = null
      window.speechSynthesis.cancel()
      localSpeech = undefined
    }
  }
  function request(name) {
    if (queue) return queue.add(name, signal => load(name, signal))
    if (!pending.has(name)) pending.set(name, load(name))
    return pending.get(name)
  }
  function label() {
    const b = document.querySelector('#sound')
    if (!b) return
    const unavailable = failed && !ctx
    b.setAttribute('aria-pressed', String(!muted && !unavailable))
    b.textContent = unavailable ? '無法播放聲音' : muted ? '聲音 關' : failed ? '聲音 開 ⚠' : '聲音 開'
    // The label sits inside the options menu, so flag trouble on the button that opens it.
    document.querySelector('#options')?.toggleAttribute('data-alert', failed && !muted)
    b.title = (failed ? '部分聲音無法播放。' : '') + (muted ? '開啟投影聲音' : '關閉投影聲音')
  }
  function warn(error) {
    console.warn('Host audio:', error.name)
    failed = true
    label()
  }
  async function load(name, signal) {
    const ctrl = new AbortController()
    const timer = signal ? null : setTimeout(() => ctrl.abort(), 20000)
    try {
      // Pages may still cache the previous performance under the same audio URL.
      const r = await fetch(embedded?.[name] ?? './audio/' + name + '.mp3', { signal: signal ?? ctrl.signal, cache: 'no-cache' })
      if (!r.ok) throw Error('Audio unavailable')
      buffers.set(name, await ctx.decodeAudioData(await r.arrayBuffer()))
      if (state?.orderAudio && name.startsWith('zh')) start()
      if (name === state?.scene || name === 'zh' + clips[greetings[state?.scene]]?.[0]) start()
      if (name.startsWith('music-')) music()
    } catch (e) {
      if (signal) throw e
      warn(e)
    } finally {
      clearTimeout(timer)
    }
  }
  function unlock() {
    if (muted || (failed && !ctx)) return
    try {
      if (!ctx) {
        ctx = new AudioContext({ sampleRate: 24000 })
        bus = ctx.createGain()
        bus.connect(ctx.destination)
        if (embedded) {
          for (const name of Object.keys(embedded)) request(name)
        } else {
          request('music-lobby')
          request('zh6')
          request('cues')
          request('zh5')
          for (const name of musicNames) request('music-' + name)
          for (const [bank] of Object.values(clips)) request('zh' + bank)
        }
        ctx.onstatechange = () => {
          if (ctx.state === 'running') start()
          else { clearSlide(); music() }
        }
      }
      if (ctx.state !== 'running') ctx.resume().then(start).catch(warn)
    } catch (e) {
      warn(e)
    }
  }
  function stop() {
    suspended = true
    clearSlide()
    music()
  }
  function clearSlide() {
    restoreVolume()
    for (const source of active) source.stop()
    active.clear()
    spoken = false
    cancelLocal()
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
  // Use audio time within a slide for resume and for the second line of a cube reveal.
  function speak(clip, offset = 0, delay = 0) {
    if (!clip || muted || !ctx || ctx.state !== 'running') return
    const [bank, start, duration] = clip
    if (play('zh' + bank, start + offset, duration - offset, 1, delay)) {
      duck(delay, duration - offset)
      spoken = true
    }
  }
  function narrate(lines, ms) {
    if (muted || !ctx) return true
    if (suspended) { suspended = false; music() }
    if (!failed && lines.some(({clip}) => !buffers.has('zh' + clip[0]) && !queue?.failed('zh' + clip[0]))) return false
    const text = lines[0]?.localText
    if (!spoken && text && window.speechSynthesis) {
      const voices = speechSynthesis.getVoices().filter(v => v.localService && /^zh[-_]/i.test(v.lang))
      const voice = voices.find(v => /TW/i.test(v.lang)) ?? voices[0]
      if (voice) {
        const u = localSpeech = new SpeechSynthesisUtterance(text)
        u.voice = voice
        u.lang = voice.lang
        u.rate = 1.08
        duck()
        u.onend = () => { localSpeech = undefined; restoreVolume() }
        u.onerror = e => { localSpeech = undefined; restoreVolume(); warn(e) }
        spoken = true
        speechSynthesis.speak(u)
      }
    }
    if (!spoken) for (const {clip, delay} of lines) {
      const offset = ms / 1000 - delay
      if (offset < clip[2]) speak(clip, Math.max(0, offset), Math.max(0, -offset))
    }
    return true
  }
  function speaking(lines, elapsedMs) {
    if (localSpeech && elapsedMs > 5000 + (lines[0]?.localText?.length ?? 0) * 500) {
      cancelLocal()
      restoreVolume()
      warn(new Error('Narration timeout'))
    }
    return !!localSpeech
  }
  function start() {
    music()
    if (state?.orderAudio && !state.paused && state.phase === 'play' && !state.brief && !spoken) {
      const clip = clips[orderVoice[state.puzzle.theme]?.[0]]
      const t = elapsed() - .25
      if (clip && t < clip[2]) speak(clip, Math.max(0,t), Math.max(0,-t))
    }
    if (state?.scoringVersion >= 8 && state.scene && !spoken && !state.paused && state.phase === 'play') {
      const clip = clips[greetings[state.scene]]
      const t = elapsed() - .35
      if (clip && t < clip[2]) speak(clip, Math.max(0, t), Math.max(0, -t))
    }
    if (state?.scoringVersion >= 6) return
    if (!track && state?.scene && !state.paused && state.phase === 'play') {
      const offset = Math.max(0, elapsed())
      track = play(state.scene, offset, lengths[state.scene], 10 ** ((sceneDb[state.scene] ?? 0) / 20))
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
  // A short glass impact with inharmonic overtones and a falling resonance.
  function glass(hz, delay = 0, strength = 1) {
    if (muted || ctx?.state !== 'running') return
    const t = ctx.currentTime + delay
    const ring = ctx.createOscillator(), env = ctx.createGain()
    ring.frequency.setValueAtTime(hz * 1.6, t)
    ring.frequency.exponentialRampToValueAtTime(hz, t + .045)
    env.gain.setValueAtTime(.0001, t)
    env.gain.exponentialRampToValueAtTime(.085 * strength, t + .005)
    env.gain.exponentialRampToValueAtTime(.0001, t + .48)
    ring.connect(env).connect(ctx.destination)
    active.add(ring)
    ring.onended = () => active.delete(ring)
    ring.start(t)
    ring.stop(t + .5)
    tone(hz * 2.73, delay, .21, .035 * strength)
    tone(hz * 4.11, delay + .012, .16, .019 * strength)
  }
  let lastTone = -Infinity
  function sent(complete) {
    const now = performance.now()
    if (!complete && now - lastTone < 350) return
    lastTone = now
    if (complete) {
      glass(620, 0, .7)
      glass(930, .12, .7)
    } else glass(1090, 0, .4)
  }
  function ability() {
    // A short downward shimmer without announcing which team or card.
    glass(880, 0, .52)
    glass(659, .09, .45)
    glass(440, .19, .38)
  }
  function joined() {
    glass(620)
  }
  function sync(s, page = 0) {
    const key = [s.seq, s.phase, s.explain, s.example, s.brief, page].join(':')
    if (moment !== key || (s.paused && !s.brief)) { clearSlide(); suspended = false }
    if (s.kind === 'order' && !s.orderAudio) {
      moment = key
      state = s
      music()
      return
    }
    if (s.scene && !(s.scoringVersion >= 6)) request(s.scene)
    if (s.scoringVersion >= 6 && moment !== key) {
      if (s.orderAudio && s.phase === 'result') {
        cue('card')
        const notes = [523, 659, 784, 1047]
        orderBeats(s.puzzle.theme).forEach((at,i) => glass(notes[i], at, .55))
      }
      if (s.phase === 'sealed') cue('lock')
      if (s.brief) glass(675, 0, .36)
      if (s.scene && s.phase === 'play') cue('medal')
      if (['board','rank','end'].includes(s.kind)) glass(740, 1.45, .7)
    }
    if (moment && moment !== key && !s.paused) {
      const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
      if (s.kind === 'intro' && s.phase === 'result' && s.scoringVersion >= 5) cue('card')
      if (s.phase === 'play' && !s.brief && !s.paused) {
        if (['order', 'draft', 'bible', 'art', 'paint', 'guess'].includes(s.kind)) {
          tone(392, 0, .18, .08, 'triangle')
          tone(523, .11, .2, .08, 'triangle')
          tone(784, .22, .28, .08, 'triangle')
        } else if (state?.brief && state.seq === s.seq) {
          glass(489)
          glass(1020, .08, .6)
        }
      }
      if (
        s.phase === 'result' &&
        ['cube', 'side', 'memory', 'port', 'bible', 'art', 'guess', 'mix'].includes(s.kind)
      )
        cue(s.void ? 'lock' : 'answer', motion && !s.void && s.options && s.kind !== 'art' ? 1.1 : 0)
      if (s.phase === 'result' && s.options && !s.void) glass(305, motion ? 1.1 : 0)
      if (s.kind === 'offer' && s.phase === 'play') cue('card')
      if ((s.kind === 'draft' && s.brief) || s.kind === 'teams') cue('lock')
      // The scoreboard slides for about a second, then lands.
      if (s.kind === 'board') [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5 + i * 0.2, 0.32, 0.07, 'triangle'))
    }
    if (key !== moment) lastSecond = null
    moment = key
    state = s
    start()
  }
  function clue(text) {
    glass(860, 0, .42)
    speak(clips[text], 0, .45)
  }
  function tick(left) {
    if (state?.phase !== 'play' || state.paused || (state.kind === 'order' && !state.orderAudio)) return
    if (state.scene) {
      const t = elapsed()
      if (state.scene === 'intro' && state.scoringVersion >= 6) {
        const sec = Math.ceil(left / 1000)
        if ([9,6,3,2,1].includes(sec) && lastSecond !== sec) {
          lastSecond = sec
          if (sec > 3) glass(700)
          else cue(sec === 1 ? 'lock' : 'tick')
        }
      } else if (state.scene === 'intro') {
        const beat = turns.findIndex(at => t >= at && t < at + .3)
        if (beat >= 0 && lastSecond !== beat) {
          lastSecond = beat
          glass(720, 0, .4)
        }
      }
      for (const row of state.podium || []) {
        if (t >= row.at && t < row.at + 0.35 && lastSecond !== row.rank) {
          lastSecond = row.rank
          glass(530, .12, .7)
          cue('medal')
        }
      }
    } else if (state.total > 0) {
      const sinceMask = state.duration - left - cubeMaskAt
      if (state.kind === 'cube' && state.hide && sinceMask >= 0 && sinceMask < 500 && lastSecond !== 'mask') {
        lastSecond = 'mask'
        glass(260, 0, .8)
      }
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
      if (muted) { clearSlide(); music() }
      else {
        unlock()
        start()
      }
      label()
    }
  }
  unlock()
  return { bind, sync, tick, narrate, speaking, clue, glass, picked, ability, sent, joined, stop, unlock }
}
