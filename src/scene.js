// Decoration only: this module reads the rendered page and never touches game state.
const colors = ['#ff8a66', '#62d9b4', '#ffd15c', '#c9aaff', '#fff4e0']
const root = document.querySelector('#app') ?? document.body
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const quiet = () => still() || document.hidden || document.body.classList.contains('paused')

const star = (x, y, r, c) =>
  `<path class="pt-star" fill="${c}" d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z"/>`
const dove = (x, y, size) =>
  `<g transform="translate(${x} ${y}) scale(${size})"><g class="pt-dove"><path fill="#fff4e0" d="M0 30Q22 12 48 26Q62 12 78 20L90 25L78 29Q70 54 38 52Q20 50 0 30Z"/><path class="pt-wing" fill="#ffc9b3" d="M28 32Q22 6 40 -14Q58 8 56 32Z"/><circle cx="77" cy="24" r="2" fill="#24102f"/></g></g>`
const scenery = `<svg class="pt-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  ${star(560, 74, 17, '#ffd15c')}${star(735, 205, 12, '#62d9b4')}${star(48, 250, 13, '#ff8a66')}${star(1555, 130, 18, '#ffd15c')}${star(860, 52, 10, '#fff4e0')}
  ${dove(610, 88, 1)}${dove(732, 42, .6)}
  <path fill="#4b1d58" d="M0 735Q190 610 420 715T850 690T1250 700T1600 640V900H0Z"/>
  <path fill="#64214f" d="M0 815Q260 720 520 805T1010 785T1600 750V900H0Z"/>
  <path fill="#7b2450" d="M0 872Q330 815 700 868T1600 838V900H0Z"/>
</svg>`
const scallops = Array.from({ length: 16 }, (_, i) =>
  `<path fill="${i % 2 ? '#64214f' : '#7b2450'}" d="M${i * 100} 0H${i * 100 + 100}V14Q${i * 100 + 50} 48 ${i * 100} 14Z"/>`).join('')
const proscenium = `<svg class="pt-prosc" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
  <path fill="#4b1d58" d="M0 0H44Q18 300 34 560T18 900H0Z M1600 0H1556Q1582 300 1566 560T1582 900H1600Z"/>
  <path fill="#7b2450" d="M0 0H24Q6 320 18 580T8 900H0Z M1600 0H1576Q1594 320 1582 580T1592 900H1600Z"/>
  ${scallops}</svg>`

// Effects outlive a redraw: they return to the new stage at the moment they had reached.
const effects = new Set()
function launch(stage, className, html, life) {
  const el = document.createElement('i')
  el.className = className
  el.setAttribute('aria-hidden', 'true')
  el.innerHTML = html
  const effect = { el, born: performance.now() }
  effects.add(effect)
  stage.append(el)
  setTimeout(() => {
    effects.delete(effect)
    el.remove()
  }, life)
}
function wipe(stage) {
  launch(stage, 'pt-wipe', colors.map((c, i) => `<b style="--i:${i};--c:${c}"></b>`).join(''), 1150)
}
function confetti(stage, count) {
  const bits = Array.from({ length: count }, (_, i) => {
    const drift = (Math.random() * 16 - 8).toFixed(1)
    return `<b style="--i:${i};--c:${colors[i % 5]};--x:${(Math.random() * 98).toFixed(1)}%;--w:${(.7 + Math.random()).toFixed(2)}cqw;--r:${i % 3 ? '50% 50% 0 0' : '.2cqw'};--d:${(1.7 + Math.random() * 1.2).toFixed(2)}s;--dx:${drift}cqw;--turn:${Math.round(Math.random() * 720 - 360)}deg"></b>`
  })
  launch(stage, 'pt-confetti', bits.join(''), 3100 + count * 14)
}

function decorate(stage) {
  const poster = stage.querySelector('.poster')
  if (poster && !poster.querySelector('.pt-scene')) {
    poster.insertAdjacentHTML('beforeend', scenery)
    poster.lastElementChild.style.setProperty('--t', -Math.round(performance.now()) + 'ms')
  }
  const canvas = stage.querySelector('#cinema > canvas')
  if (canvas && !stage.querySelector('.pt-prosc')) canvas.insertAdjacentHTML('afterend', proscenium)
}
function cutTitles() {
  for (const h1 of root.querySelectorAll('.poster section h1')) {
    if (h1.childElementCount || h1.textContent !== '天選之夜') continue
    h1.innerHTML = [...h1.textContent].map((c, i) => `<span class="pt-c" style="--i:${i}">${c}</span>`).join('')
  }
}

let lastView, lastResult, lastWinner
function scan() {
  cutTitles()
  const stage = document.querySelector('#stage')
  if (!stage) return
  decorate(stage)
  for (const { el, born } of effects) {
    if (el.isConnected) continue
    el.style.setProperty('--t', Math.round(performance.now() - born) + 'ms')
    stage.append(el)
  }

  const has = (selector) => !!stage.querySelector(selector)
  const place = has('#cinema') ? 'film' : has('.playbill') ? 'acts' : has('.poster') ? 'poster' : has('.brief') ? 'brief' : 'board'
  const round = stage.querySelector('.board header > b')?.textContent ?? ''
  const base = (stage.dataset.kind ?? '') + '|' + round
  const verdict = has('.verdict')
  const view = base + '|' + place
  if (view !== lastView) {
    if (place === 'poster') stage.classList.add('pt-in')
    // A result keeps its own staged reveal, so no paper crosses it.
    // A timed question must be visible from the first second.
    if (place === 'board' && stage.dataset.phase === 'play') {
      for (const effect of effects) if (effect.el.classList.contains('pt-wipe')) {
        effect.el.remove()
        effects.delete(effect)
      }
    } else if (lastView !== undefined && !verdict && !quiet()) wipe(stage)
    lastView = view
  }

  const result = verdict ? base : ''
  if (result !== lastResult) {
    lastResult = result
    if (result) {
      setTimeout(() => {
        const now = document.querySelector('#stage')
        if (now?.querySelector('.verdict') && lastResult === result && !quiet()) confetti(now, 26)
      }, stage.dataset.kind === 'art' ? 100 : 1150)
    }
  }

  const winner = stage.querySelector('#headliner .laureates')?.parentElement.textContent ?? ''
  if (winner !== lastWinner) {
    lastWinner = winner
    if (winner && !quiet()) confetti(stage, 54)
  }
}

let queued = false
new MutationObserver(() => {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    scan()
  })
}).observe(root, { childList: true, subtree: true })
scan()

// Paper snips under the finger. The tap itself continues untouched.
document.addEventListener('pointerdown', (event) => {
  if (quiet() || !event.target.closest?.('#player :is(.option, .cta):not(:disabled)')) return
  const el = document.createElement('i')
  el.className = 'pt-snip'
  el.setAttribute('aria-hidden', 'true')
  el.style.left = event.clientX + 'px'
  el.style.top = event.clientY + 'px'
  el.innerHTML = Array.from({ length: 8 }, (_, i) => {
    const angle = i * Math.PI / 4
    return `<b style="--c:${colors[i % 5]};--dx:${Math.round(Math.cos(angle) * 46)}px;--dy:${Math.round(Math.sin(angle) * 46)}px"></b>`
  }).join('')
  document.body.append(el)
  setTimeout(() => el.remove(), 550)
}, { passive: true })
