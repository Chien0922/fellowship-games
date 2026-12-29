import { scenes } from './story.js'
import { drawStage } from './stage-art.js'

export function cinema(s) {
  const label = scenes[s.scene].title
  return `<div id="cinema">
    <canvas width="1440" height="810" aria-hidden="true"></canvas>
    <div class="chapter">${label[0]} <span>${label[1]}</span></div>
    <div class="clock"><span>在線 / Online ${s.online} / ${s.present}</span>　${s.paused ? '暫停 · Paused' : '<time></time>'}</div>
    <div id="headliner"></div>
    <div id="story"><div></div><span lang="en"></span></div>
    </div>`
}

function announce(box, row) {
  const n = row.names.length
  const names = document.createElement('div')
  names.className = 'laureates'
  const cols = Math.ceil(n / 8)
  names.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)'
  names.style.fontSize = Math.min(7, 7.1 / cols, 24 / Math.min(n, 8)) + 'cqw'
  for (const name of row.names) {
    const item = document.createElement('bdi')
    item.textContent = name
    names.append(item)
  }
  const label = document.createElement('strong')
  label.textContent =
    (n > 1 ? '並列' : '') +
    ['', '冠軍', '亞軍', '季軍'][row.rank] +
    '　' +
    (n > 1 ? 'TIED ' : '') +
    ['', '1ST', '2ND', '3RD'][row.rank]
  const score = document.createElement('span')
  score.textContent = row.score + ' 分  ·  POINTS'
  box.replaceChildren(label, names, score)
}

// Seek from the room clock even after a late render, a new connection or a restored tab.
export function runCinema(s, position) {
  const panel = document.querySelector('#cinema')
  const canvas = panel.querySelector('canvas')
  const headline = panel.querySelector('#headliner')
  const sub = panel.querySelector('#story')
  const lines = scenes[s.scene].lines
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  let last = -1,
    caption,
    rank
  function frame() {
    if (!panel.isConnected) return
    const t = position()
    if (last < 0 || t - last >= 1 / 32) {
      const line = lines.findLast((x) => t >= x[0]) ?? lines[0]
      if (last < 0 || !reduce || caption !== line) {
        drawStage(canvas, s.scene, t, s.duration / 1000, reduce)
      }
      if (caption !== line) {
        sub.firstElementChild.textContent = line[1]
        sub.lastElementChild.textContent = line[2]
        caption = line
      }
      if (!reduce && line[1]) {
        const enter = Math.max(0, 1 - (t - line[0]) / .36) ** 2
        sub.style.opacity = String(1 - .6 * enter)
        sub.style.transform = 'translateY(' + enter * .7 + 'cqw)'
      }
      const row = s.podium?.findLast((x) => t >= x.at && t < 15.6)
      if (rank !== row) {
        if (row) announce(headline, row)
        else headline.replaceChildren()
        rank = row
      }
      if (s.scene === 'intro' && t >= 30 && !headline.hasChildNodes())
        headline.innerHTML = '<div class="feature-title">天選之夜<span>THE CHOSEN NIGHT</span></div>'
      if (s.scene === 'podium' && !row && headline.dataset.ending !== String(t >= 15.6)) {
        headline.dataset.ending = String(t >= 15.6)
        headline.innerHTML =
          t < 15.6
            ? '<div class="feature-title">今夜揭榜<span>THE WINNERS</span></div>'
            : '<div class="feature-title">留一個位子<span>A SEAT FOR YOU</span></div>'
      }
      if (!reduce && headline.hasChildNodes()) {
        const at = row?.at ?? (s.scene === 'intro' ? 30 : t < 15.6 ? 0 : 15.6)
        const u = Math.min(1, (t - at) / (row ? 0.42 : 0.8))
        headline.style.opacity = String(1 - (1 - u) ** 3)
        const zoom = row ? 1 + .12 * (1 - u) ** 2 : 1
        headline.style.transform = 'translateY(' + (1 - u) ** 3 * 1.2 + 'cqw) scale(' + zoom + ')'
      }
      last = t
    }
    if (!s.paused && s.phase === 'play') requestAnimationFrame(frame)
  }
  frame()
}
