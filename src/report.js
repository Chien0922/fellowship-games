// The keepsake is drawn on the player's own phone. Nothing is uploaded.
import { animal, color } from './looks.js'
export const awards = {
  side: ['聖經通', 'Bible buff'],
  cube: ['透視眼', 'X-ray eyes'],
  memory: ['記憶王', 'Memory ace'],
  port: ['談判高手', 'Deal maker'],
  bible: ['猜謎高手', 'Riddle master'],
  art: ['故事達人', 'Story expert'],
  guess: ['神猜手', 'Mind reader'],
  mix: ['全能選手', 'All-rounder'],
}
// The chapter where this player got closest to full marks.
export function award(chapters) {
  const best = chapters.reduce((a, b) => (b[1] / b[2] > a[1] / a[2] ? b : a), ['', 0, 1])
  return best[1] > 0 ? awards[best[0]] : ['勇敢參加', 'Good sport']
}
export function drawReport(canvas, { photo, look, name, rank, total, score, team, title, rows, en }) {
  const c = canvas.getContext('2d')
  canvas.width = 1080
  canvas.height = 1350
  const g = c.createLinearGradient(0, 0, 0, 1350)
  g.addColorStop(0, '#17386a')
  g.addColorStop(0.55, '#0a1731')
  g.addColorStop(1, '#050c1b')
  c.fillStyle = g
  c.fillRect(0, 0, 1080, 1350)
  c.strokeStyle = '#d8ae64'
  c.lineWidth = 4
  c.strokeRect(36, 36, 1008, 1278)
  c.lineWidth = 1.5
  c.strokeRect(52, 52, 976, 1246)
  const sans = '"Noto Sans TC Variable","PingFang TC",system-ui,sans-serif'
  const write = (text, x, y, font, fill, align = 'center', width = 900) => {
    c.font = font
    c.fillStyle = fill
    c.textAlign = align
    c.fillText(text, x, y, width)
  }
  write(en ? 'THE CHOSEN NIGHT' : '天選之夜', 540, 146, '700 58px ' + sans, '#ffe3a1')
  c.fillStyle = color(look)
  c.beginPath()
  c.arc(540, 310, 116, 0, 7)
  c.fill()
  c.textBaseline = 'middle'
  if (photo) {
    c.save()
    c.clip()
    c.drawImage(photo, 424, 194, 232, 232)
    c.restore()
  } else write(animal(look), 540, 318, '138px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif', '#000')
  c.textBaseline = 'alphabetic'
  write(name, 540, 510, '700 62px ' + sans, '#fff8e9')
  write((en ? '“' : '「') + title + (en ? '”' : '」'), 540, 584, '600 42px ' + sans, '#efc981')
  write(en ? 'No. ' + rank + ' of ' + total : '第 ' + rank + ' 名 / 共 ' + total + ' 人', 540, 700, '800 72px ' + sans, '#fff8e9')
  write(score + (en ? ' pts' : ' 分') + (team ? (en ? '  ·  Team ' : '　·　') + team + (en ? '' : ' 隊') : ''), 540, 770, '600 44px ' + sans, '#bdcde5')
  rows.forEach(([label, value, full], i) => {
    const y = 850 + i * (400 / Math.max(rows.length, 5))
    write(label, 130, y + 26, '600 34px ' + sans, '#fff8e9', 'left', 220)
    c.fillStyle = '#1c335c'
    c.fillRect(370, y, 390, 30)
    c.fillStyle = '#e2ae5f'
    c.fillRect(370, y, 390 * Math.max(0, Math.min(1, value / full)), 30)
    write(value + ' / ' + full, 950, y + 27, '700 32px ' + sans, '#ffe3a1', 'right', 200)
  })
}
