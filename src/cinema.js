import { scenes, titleAt, closingAt } from './story.js'
import { showPhotos } from './photos.js'
import { animal, color } from './looks.js'
import { drawStage } from './stage-art.js'

export function cinema(s) {
  if (s.scoringVersion >= 6) return '<div id="cinema" class="gala' + (s.paused ? ' frozen' : '') + '">' +
    '<div class="curtain"></div><div class="chapter">天選之夜</div><div class="clock">' +
    (s.paused ? '暫停' : '<time></time> 秒') + '</div><div id="headliner"></div></div>'
  const label = scenes[s.scene].title
  return `<div id="cinema">
    <canvas width="1440" height="810" aria-hidden="true"></canvas>
    <div class="chapter">${label[0]}</div>
    <div class="clock"><span>在線 ${s.online} / ${s.present}</span>　${s.paused ? '暫停' : (s.scene === 'intro' ? '片頭剩餘 ' : '過場剩餘 ') + '<time></time> 秒'}</div>
    <div id="headliner"></div>
    <div id="story"><div></div></div>
    </div>`
}

function announce(box, row) {
  const n = row.names.length
  const names = document.createElement('div')
  names.className = row.rank === 1 && n > 1 ? 'laureates tied' : 'laureates'
  const cols = Math.ceil(n / 8)
  names.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)'
  names.style.fontSize = Math.min(7, 7.1 / cols, 24 / Math.min(n, 8)) + 'cqw'
  for (const [index, name] of row.names.entries()) {
    const item = document.createElement('bdi')
    if (row.looks) {
      item.className = 'named'
      item.dataset.face = animal(row.looks[index])
      item.style.setProperty('--c', color(row.looks[index]))
    }
    item.textContent = name
    names.append(item)
  }
  const label = document.createElement('strong')
  label.textContent =
    (n > 1 ? '並列' : '') +
    ['', '冠軍', '亞軍', '季軍'][row.rank]
  const score = document.createElement('span')
  score.textContent = row.score + ' 分'
  box.replaceChildren(label, names, score)
}

function runGala(panel, s, position) {
  const head = panel.querySelector('#headliner')
  const opening = [
    ['天選之夜', '看大螢幕，手機作答'],
    ['個人戰', '數方塊　選答案　搶席位'],
    ['團隊戰', '猜線索　看場景　你畫我猜'],
  ]
  let last
  function frame() {
    if (!panel.isConnected) return
    const t = position()
    const row = s.podium?.findLast(x => t >= x.at)
    const step = s.scene === 'podium' ? 'p' + (row?.rank ?? 0) : t < 9 ? Math.floor(t / 3) : Math.min(5, 3 + Math.floor(t - 9))
    if (step !== last) {
      last = step
      if (row) {
        announce(head, row)
        showPhotos(head)
      } else {
        const [title, line] = s.podium ? ['今夜揭榜','個人分 ＋ 團隊分'] : opening[step] ?? [6 - step, '準備開始']
        head.innerHTML = '<div class="feature-title">' + title + '</div><p>' + line + '</p>'
      }
      panel.dataset.beat = step
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        head.animate([{ opacity: .1, transform: 'translateY(2cqw) scale(.94)' }, { opacity: 1, transform: 'none' }],
          { duration: 410, easing: 'ease-out' })
    }
    if (!s.paused && t < s.duration / 1000) requestAnimationFrame(frame)
  }
  frame()
}

// Seek from the room clock even after a late render, a new connection or a restored tab.
export function runCinema(s, position) {
  const panel = document.querySelector('#cinema')
  if (s.scoringVersion >= 6) return runGala(panel, s, position)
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
        caption = line
      }
      if (!reduce && line[1]) {
        const enter = Math.max(0, 1 - (t - line[0]) / .36) ** 2
        sub.style.opacity = String(1 - .6 * enter)
        sub.style.transform = 'translateY(' + enter * .7 + 'cqw)'
      }
      const row = s.podium?.findLast((x) => t >= x.at && t < closingAt)
      if (rank !== row) {
        if (row) announce(headline, row)
        else headline.replaceChildren()
        rank = row
      }
      if (s.scene === 'intro' && t >= titleAt && !headline.hasChildNodes())
        headline.innerHTML = '<div class="feature-title">天選之夜</div>'
      if (s.scene === 'podium' && !row && headline.dataset.ending !== String(t >= closingAt)) {
        headline.dataset.ending = String(t >= closingAt)
        headline.innerHTML =
          t < closingAt
            ? '<div class="feature-title">今夜揭榜</div>'
            : ''
      }
      if (!reduce && headline.hasChildNodes()) {
        const at = row?.at ?? (s.scene === 'intro' ? titleAt : t < closingAt ? 0 : closingAt)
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
