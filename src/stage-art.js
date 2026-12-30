import { turns, titleAt, closingAt, inviteAt } from './story.js'
import { sky } from './observatory.js'
// 以秒數取樣，每幀都能獨立重畫。細刻線和布景只在第一次上場時繪製。
const gold = '#efc981', ivory = '#fff8e9', blue = '#091327'
const { cos, sin, PI } = Math
const turn = 2 * PI
const plates = new Map()

function plate(name, width, height, paint) {
  if (!plates.has(name)) {
    const sheet = document.createElement('canvas')
    sheet.width = width
    sheet.height = height
    paint(sheet.getContext('2d'))
    plates.set(name, sheet)
  }
  return plates.get(name)
}

function ease(t, start, end) {
  const p = Math.min(1, Math.max(0, (t - start) / (end - start)))
  return p * p * (3 - 2 * p)
}

function gradient(c, x, y, u, v, ...colors) {
  const g = c.createLinearGradient(x, y, u, v)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function path(c, d, fill, stroke, weight = 1) {
  const shape = typeof d === 'string' ? new Path2D(d) : d
  if (fill) {
    c.fillStyle = fill
    c.fill(shape)
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = weight
    c.stroke(shape)
  }
}

function oval(c, x, y, w, h, fill, stroke, weight) {
  const p = new Path2D()
  p.ellipse(x, y, w, h, 0, 0, turn)
  path(c, p, fill, stroke, weight)
}

function glow(c, x, y, w, h, color) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function star(c, x, y, size, color = ivory) {
  c.save()
  c.translate(x, y)
  c.scale(size / 100, size / 100)
  path(c, 'M0 -100Q6 -8 65 0Q6 8 0 100Q-6 8 -65 0Q-6 -8 0 -100', color)
  c.restore()
}

function rays(c, count, r, length, color) {
  c.save()
  for (let i = 0; i < count; i++) {
    const end = r + length * (i % 6 === 0 ? 1 : i % 2 === 0 ? 0.83 : 0.7)
    path(c, 'M-0.65 ' + r + 'L0 ' + end + 'L0.65 ' + r, color)
    c.rotate(turn / count)
  }
  c.restore()
}

function hall(c) {
  c.fillStyle = gradient(c, 0, 0, 0, 570, '#040a19', '#112952', '#305077')
  c.fillRect(0, 0, 1440, 810)
  c.save()
  c.translate(720, 372)
  for (const radius of [354, 361, 372, 410, 414, 448, 492]) {
    oval(c, 0, 0, radius, radius, null, '#eac48a44', radius === 414 ? 3 : 1)
  }
  rays(c, 360, 374, 33, '#ffe5b666')
  for (let i = 0; i < 40; i++) {
    star(c, 0, 389, i % 5 === 0 ? 13 : 5, '#f8d99899')
    c.rotate(turn / 40)
  }
  c.restore()
  // 舞台兩側的絲絨褶、吊飾與廳柱。
  for (const side of [-1, 1]) {
    c.save()
    c.translate(side < 0 ? 1440 : 0, 0)
    c.scale(side, 1)
    for (let i = 0; i < 3; i++) {
      const x = i * 88
      c.fillStyle = gradient(c, x, 0, x + 88, 0, '#020717', '#1b3358', '#081124', '#080d20')
      c.fillRect(x, 0, 88, 530)
      for (let k = 10; k < 88; k += 7) {
        c.fillStyle = k === 10 ? '#d5a666aa' : '#8bb4e326'
        c.fillRect(x + k, 0, 1, 530)
      }
    }
    for (let i = 0; i <= 6; i++) {
      const x = 350 - i * 52
      const fold = 'M-30 -20H' + x + 'Q' + (x - 32) + ' ' + (260 + i * 12) + ' -30 445Z'
      path(c, fold, gradient(c, x - 84, 0, x + 4, 54, '#020616', '#172e53', '#0e1f42', '#294676', '#030817'),
        i ? '#739bd45c' : '#dbb574bc', i ? 1 : 3)
    }
    path(c, 'M341 -20Q309 257 -30 438M319 -20Q290 249 -30 425', null, '#e9c58780')
    for (const [x, y, r] of [[112, 461, 9], [204, 350, 7], [296, 301, 15], [335, 173, 7], [383, 108, 10]]) {
      path(c, 'M' + x + ' 0v' + y, null, '#dbb57488')
      oval(c, x, y - 27, 3, 3, gold)
      star(c, x, y, r, gold)
      glow(c, x, y, r * 3, r * 3, '#ffcb7255')
    }
    c.restore()
  }
  c.fillStyle = gradient(c, 0, 478, 0, 735, '#0a1730', '#284066', '#040917')
  c.fillRect(0, 478, 1440, 332)
  for (let i = -36; i <= 36; i++) {
    path(c, 'M' + (720 + i * 27) + ' 478L' + (720 + i * 218) + ' 810', null, '#87b9f033')
  }
  for (let i = 0; i < 9; i++) {
    c.fillStyle = '#83abdc3a'
    c.fillRect(0, 478 + i ** 2 * 3, 1440, 1.4)
  }
  glow(c, 720, 513, 682, 65, '#a6d8ff57')
  oval(c, 720, 558, 518, 68, '#050d20', '#c2965266', 2)
  oval(c, 720, 531, 518, 68, gradient(c, 0, 465, 0, 598, '#7c8ca3', '#20345a', '#060d21'), '#d2aa70ca', 2)
  oval(c, 720, 531, 493, 60, null, '#ffe1ac77')
}

function spotlight(c, source, target, width, alpha) {
  c.save()
  c.globalAlpha *= alpha
  c.transform(1, 0, (target - source) / 550, 1, source, 0)
  const beam = gradient(c, 0, -35, 0, 550, '#fff3c4c9', '#ffe8ae4a', '#ffedbb00')
  for (let i = 0; i < 14; i++) {
    c.globalAlpha *= i === 0 ? 0.115 : 0.95
    const r = width * (1.06 - i * 0.044)
    path(c, 'M-32 -30H32L' + r + ' 550H-' + r + 'Z', beam)
  }
  c.restore()
}

// 翼背椅朝畫面右方，鏡像後成為對座。
function fauteuil(c) {
  c.scale(2, 2)
  const rim = gradient(c, 0, 0, 120, 372, '#8e5427', '#fff4c2', '#bb7b3d', '#ffdf96', '#55351e')
  const velvet = gradient(c, 0, 18, 170, 204, '#7e9bc1', '#274b73', '#0a1d39', '#30547c')
  for (const [x, y, dx] of [[84, 218, -3], [200, 212, 9], [176, 245, 14], [39, 254, -12]]) {
    c.save()
    c.translate(x, y)
    path(c, 'M-12 0H12Q3 27 8 46L' + (dx + 3) + ' 110h-7L-7 46Q-3 22 -12 0', '#321f1c', rim, 2)
    for (const h of [26, 33, 44, 104]) oval(c, h > 100 ? dx : 0, h, h > 100 ? 5 : 9, 3, rim)
    c.restore()
  }
  path(c, 'M57 231Q37 63 20 49Q79 -17 151 28L159 206L91 262Z', '#050d1c', rim, 7)
  const cushion = new Path2D('M58 224Q57 99 30 53Q83 0 145 33L154 210Z')
  path(c, cushion, velvet, rim, 2)
  c.save()
  c.clip(cushion)
  c.transform(1, -0.2, 0.13, 1, 0, 0)
  for (let i = -6; i < 7; i++) {
    path(c, 'M' + (i * 42) + ' 10l164 252m0 -252l-164 252', null, '#021029aa', 3)
    for (let j = 0; j <= 6; j++) {
      const x = i * 42 + (j % 2) * 21, y = 10 + j * 32.25
      glow(c, x, y, 10, 10, '#00081bee')
      oval(c, x, y, 2.5, 2.5, rim)
    }
  }
  c.restore()
  path(c, 'M32 224L153 200L220 209L210 249L173 271L33 268Z', '#091327', rim, 3)
  path(c, 'M36 220Q114 182 208 199Q231 206 212 227L179 250L40 246Z', velvet, rim, 2)
  path(c, 'M37 223L172 230L211 204M173 231V247', null, '#fff3bda8', 1.5)
  for (let x = 55; x < 172; x += 8) oval(c, x, 236 + x / 35, 1.6, 1.6, rim)
  path(c, 'M46 255Q107 270 172 256M46 260Q107 278 172 260', null, rim)
  star(c, 112, 261, 8, gold)
  for (const [x, y] of [[141, 135], [37, 169]]) {
    c.save()
    c.translate(x, y)
    if (x < 100) c.scale(1.65, 1)
    path(c, 'M0 0Q45 13 74 4Q92 4 83 21L77 69H67Q75 26 65 23L0 18Z', '#0e213c', rim, 3)
    path(c, 'M1 12Q38 20 67 14M77 23L72 64', null, '#ffda9877')
    oval(c, 75, 13, 10, 10, rim)
    oval(c, 75, 13, 5, 5, '#423121')
    star(c, 75, 13, 4, gold)
    c.restore()
  }
  path(c, 'M19 39Q39 88 43 238Q32 256 25 237Q28 111 11 43Z', '#162c48', rim, 3)
  oval(c, 15, 36, 10, 14, rim)
  star(c, 15, 29, 12)
  star(c, 87, 16, 15, gold)
}

function furniture(c, second, zoom, camera, pull = 0) {
  c.save()
  c.translate(720 + camera, 378)
  c.scale(zoom, zoom)
  const chair = plate('chair', 476, 750, fauteuil)
  for (const side of [-1, 1]) {
    c.save()
    c.scale(-side, 1)
    if (side === 1) {
      c.globalAlpha *= second
      c.translate(-74 * pull, 0)
    }
    glow(c, -222, 159, 155, 33, '#000413df')
    for (const [x, y] of [[-332, 169], [-277, 133], [-168, 160], [-149, 127]]) {
      glow(c, x, y, 46, 7, '#030611f0')
    }
    c.drawImage(chair, -358, -195, 238, 375)
    c.restore()
  }
  const brass = gradient(c, -32, 0, 32, 0, '#291a19', '#b87c44', '#fae0a2', '#73503c', '#140f17')
  glow(c, 0, 158, 180, 24, '#000212f4')
  oval(c, 0, 152, 72, 11, '#100e16', gold)
  path(c, 'M-54 150Q-6 143 -16 91Q-4 65 -41 37H41Q4 65 16 91Q6 143 54 150Z', brass, gold)
  for (const h of [73, 79, 98, 125]) oval(c, 0, h, 18, 4, brass, gold)
  path(c, 'M-151 13H151V33A151 25 0 0 1 -151 33Z',
    gradient(c, -151, 0, 151, 0, '#100f1b', '#745334', '#191727', '#07091c'), gold, 2)
  for (let i = 0; i <= 40; i++) {
    const a = i * PI / 40
    oval(c, 149 * cos(a), 24 + 24 * sin(a), 1 + sin(a), 1.5, '#ffde9d99')
  }
  oval(c, 0, 13, 151, 28, gradient(c, 0, -15, 0, 41, '#ffd890', '#a18365', '#231f2b'), gold, 3)
  oval(c, 0, 13, 140, 23, null, '#ffe9b99c')
  glow(c, 0, 11, 135, 25, '#ffebbbbc')
  c.restore()
}

function engravedCard(c, motif) {
  c.translate(130, 210)
  const foil = gradient(c, -125, -182, 119, 194, '#ffedb8', '#ad7435', '#fff5c6', '#b47d3d', '#f6d493')
  const face = motif === 'star' || motif === 'blank'
  const paper = face
    ? gradient(c, -110, -155, 120, 205, '#fffdf0', '#fff3cf', '#dfbd81', '#ffedc6')
    : gradient(c, -116, -197, 119, 194, '#3e6092', '#12284a', '#050d20', '#263d60')
  const ink = face ? '#8f633a' : gold
  const rect = new Path2D()
  rect.roundRect(-125, -205, 250, 410, 14)
  path(c, rect, paper, foil, 5)
  path(c, 'M-115 -195H115V195H-115Z', null, ink, 1.5)
  const trim = new Path2D('M-88 -188H88Q90 -170 108 -168V168Q90 170 88 188H-88Q-90 170 -108 168V-168Q-90 -170 -88 -188Z')
  path(c, trim, null, ink, 2)
  if (motif === 'blank') {
    for (const y of [-165, 165]) star(c, 0, y, 11, ink)
    return
  }
  c.save()
  c.clip(trim)
  for (let i = -16; i <= 16; i++) {
    path(c, 'M' + (i * 24) + ' -195l260 390m0 -390l-260 390', null, face ? '#ab7a3420' : '#efd09b52', 0.8)
  }
  c.restore()
  for (const y of [-165, 165]) {
    star(c, 0, y, 14, ink)
    for (const x of [-54, 54]) oval(c, x, y, 21, 1, ink)
  }
  if (motif === 'back') {
    for (let i = 0; i < 5; i++) {
      const s = 40 + 7 * i
      path(c, 'M0 -' + (s * 1.6) + 'L' + s + ' 0L0 ' + (s * 1.6) + 'L-' + s + ' 0Z', i ? null : blue, foil)
    }
    star(c, 0, 0, 41, foil)
    return
  }
  c.save()
  c.scale(0.67, 1)
  rays(c, 180, 64, 88, ink)
  c.restore()
  path(c, 'M0 -123L76 0L0 123L-76 0Z', '#0b1932', foil, 3)
  path(c, 'M0 -110L68 0L0 110L-68 0Z', null, gold, 1.5)
  if (motif === 'observe') {
    path(c, 'M-49 0Q0 -61 49 0Q0 61 -49 0Z', null, foil, 5)
    oval(c, 0, 0, 17, 17, gold)
    oval(c, 0, 0, 9, 9, blue)
    star(c, 6, -6, 7, ivory)
  } else if (motif === 'trust') {
    path(c, 'M-51 -15L-36 -38L-12 -38L0 -26L12 -38L36 -38L51 -15L0 43Z M-51 -15L-17 -7L0 -26L17 -7L51 -15 M-17 -7L0 43L17 -7', null, foil, 4)
  } else if (motif === 'moon') {
    path(c, 'M14 -48C-51 -43 -47 43 30 25C-6 79 -80 -16 14 -48', foil, gold, 2)
    star(c, 11, -10, 22)
  } else if (motif === 'sun') {
    rays(c, 24, 25, 24, gold)
    oval(c, 0, 0, 20, 20, foil)
  } else {
    star(c, 0, 0, 76, foil)
    star(c, 0, 0, 34)
  }
}

// 以垂直窄條投射繞 Y 軸翻動的卡，近側較大，正反面切換時仍留下紙邊。
function card(c, motif, x, y, scale, tilt, yaw = 0, pitch = 1, shine = 0) {
  const depth = sin(yaw), facing = Math.abs(cos(yaw))
  const side = yaw < -PI / 2 ? 'blank' : cos(yaw) < 0 ? 'back' : motif
  const sheet = plate(side, 260, 420, ctx => engravedCard(ctx, side))
  c.save()
  c.translate(x, y)
  c.rotate(tilt)
  c.scale(scale, scale * pitch)
  if (Math.abs(depth) < 0.01) {
    c.drawImage(sheet, -130, -210)
    if (shine > 0 && shine < 1) {
      const p = 810 * shine - 405
      c.beginPath()
      c.roundRect(-125, -205, 250, 410, 14)
      c.clip()
      c.fillStyle = gradient(c, p - 80, -48, p + 80, 48, '#fff8e900', '#fff8e922', '#fff8e971', '#fff8e900')
      c.fillRect(-125, -205, 250, 410)
    }
  } else {
    const z = depth * Math.sign(cos(yaw)) / 770
    c.fillStyle = gold
    c.fillRect(-2, -202, 4, 404)
    for (let i = -130; i < 130; i += 5) {
      const left = i * facing / (1 + i * z)
      const right = (i + 5) * facing / (1 + (i + 5) * z)
      const height = 420 / (1 + (i + 2.5) * z)
      c.drawImage(sheet, i + 130, 0, 5, 420, left, -height / 2, right - left + 0.7, height)
    }
  }
  c.restore()
}

// 光帶從第一張椅背移向對座，邀請卡隨後遞出。
function sharedLight(c, t) {
  const u = ease(t, 5.35, 7.4)
  if (!u) return
  c.save()
  c.globalAlpha *= 1 - ease(t, 8.8, 10.2)
  c.translate(720, 0)
  const trace = new Path2D()
  for (let i = 0; i <= 60; i++) {
    const a = u * i / 60
    const x = (a - 0.5) * 513, y = 203 - 83 * sin(a * PI)
    trace.lineTo(x, y)
    if (i === 60) {
      glow(c, x, y, 68, 68, '#ffdb89a3')
      star(c, x, y, 23)
    }
  }
  path(c, trace, null, '#f4c78323', 8)
  path(c, trace, null, '#ffe8b7ac', 1.7)
  for (let i = 0; i <= 10; i++) {
    const a = i / 10
    star(c, (a - 0.5) * 513, 203 - 83 * sin(a * PI), ease(u, a - 0.03, a + 0.05) * (i % 2 ? 11 : 5), gold)
  }
  c.restore()
}

function invitation(c, t) {
  const rise = ease(t, 9.9, 11.45)
  const write = ease(t, 19.4, 20.7)
  c.save()
  c.globalAlpha *= 1 - ease(t, 21.55, titleAt)
  c.save()
  c.globalAlpha *= 1 - rise * .88
  furniture(c, ease(t, 5.35, 6.9), 1.13, 140 * (1 - ease(t, 4, 7)), ease(t, 7.4, 9.3))
  sharedLight(c, t)
  c.restore()
  const faces = ['observe', 'trust', 'blank']
  for (let i = 0; i < faces.length; i++) {
    const at = turns[i]
    const flip = ease(t, at, at + .65)
    const focus = ease(t, at, at + .5) - ease(t, at + 1.75, at + 2.3)
    const bring = i === 2 ? write : 0
    const x = 720 + 140 * (1 - ease(t, 4, 7)) + (i - 1) * (54 + 264 * rise) * (1 - bring)
    const y = 390 - rise * 80 - 14 * focus + (i - 1) ** 2 * 9
    c.save()
    if (i !== 2) c.globalAlpha *= 1 - ease(t, 18.85, 19.4)
    if (focus || bring) glow(c, x, y, 280, 320, '#ffda89a8')
    card(c, faces[i], x, y, .19 + .66 * rise + .08 * focus + .19 * bring,
      (i - 1) * .055 * (1 - bring), PI * (1 - flip), .24 + .76 * rise, ease(t, at + .35, at + 1.2))
    if (flip > .55) {
      c.globalAlpha *= ease(t, at + .35, at + .7)
      c.textAlign = 'center'
      c.fillStyle = ivory
      c.font = 'bold 40px "Songti TC", serif'
      c.fillText(['觀察', '信任', '抉擇'][i], x, 576)
    }
    c.restore()
  }
  c.restore()
}

// The chair is pulled out on the opposite side this time. The invitation belongs to everyone.
function closing(c, t, reduced) {
  const ink = reduced ? Number(t >= inviteAt) : ease(t, inviteAt, inviteAt + 3.25)
  c.save()
  c.globalAlpha *= reduced ? 1 : ease(t, closingAt, closingAt + .7)
  c.save()
  c.translate(1440, 0)
  c.scale(-1, 1)
  furniture(c, 1, 1.26, 0, reduced ? 1 : ease(t, inviteAt, inviteAt + 2.3))
  c.restore()
  const lift = reduced ? 1 : ease(t, closingAt, closingAt + 1.8)
  const y = 390 - 96 * lift
  glow(c, 720, y, 340, 330, '#ffda8988')
  card(c, 'blank', 720, y, .27 + .82 * lift, 0, 0, .25 + .75 * lift)
  c.textAlign = 'center'
  c.fillStyle = '#49311f'
  c.font = 'bold 36px "Songti TC", serif'
  for (const [i, line] of ['下一次', '換我替你', '留一個位子'].entries()) {
    const width = c.measureText(line).width
    c.save()
    c.beginPath()
    c.rect(718 - width / 2, y - 102 + i * 65, (width + 4) * Math.min(1, Math.max(0, ink * 3 - i)), 60)
    c.clip()
    c.fillText(line, 720, y - 60 + i * 65)
    c.restore()
  }
  c.restore()
}

function badge(c, t) {
  const rise = ease(t, titleAt - .45, titleAt + .6)
  const y = 312 - 153 * rise
  c.save()
  c.globalAlpha = ease(t, titleAt - .45, titleAt + .2)
  glow(c, 720, y, 320, 255, '#f7c3634d')
  c.translate(720, y)
  const scale = 1.18 - rise * 0.66
  c.scale(scale, scale)
  c.save()
  c.rotate(t * 0.066)
  rays(c, 144, 94, 93, gold)
  c.restore()
  oval(c, 0, 0, 84, 84, blue, gold, 2)
  path(c, 'M0 -120L73 0L0 120L-73 0Z', blue, gold, 3)
  path(c, 'M0 -110L66 0L0 110L-66 0Z', null, gold)
  star(c, 0, 0, 87, gold)
  star(c, 0, 0, 49)
  c.restore()
}

function balance(c, t) {
  const angle = 0.19 * sin(1.8 * t) * (1 - ease(t, 3.6, 6.2))
  const brass = gradient(c, 702, 0, 739, 0, '#714822', '#ffebac', '#925d33')
  path(c, 'M720 117L741 456Q746 493 799 497V509H641V497Q694 493 699 456Z', brass, gold)
  oval(c, 720, 508, 91, 12, blue, gold, 3)
  c.save()
  c.translate(720, 206)
  c.rotate(angle)
  const bar = gradient(c, -275, 0, 275, 0, gold, '#945e39', ivory, '#945e39', gold)
  path(c, 'M-275 0Q-157 32 0 -21Q157 32 275 0Q185 49 0 12Q-185 49 -275 0', bar, gold)
  for (const side of [-1, 1]) {
    c.save()
    c.translate(side * 265, 5)
    c.rotate(-angle)
    oval(c, 0, 0, 8, 8, blue, gold, 3)
    path(c, 'M-107 211L0 8L107 211', null, gold, 2)
    glow(c, 0, 184, 132, 100, '#ffcd775c')
    card(c, side === -1 ? 'moon' : 'sun', 0, 137, 0.36, 0)
    path(c, 'M-121 211Q0 300 121 211Z', bar, gold, 2)
    oval(c, 0, 211, 121, 6, '#3d3341', gold, 2)
    star(c, 0, 258, 14, gold)
    c.restore()
  }
  c.restore()
  oval(c, 720, 206, 32, 32, blue, gold, 3)
  star(c, 720, 206, 26, gold)
}

function interlude(c, scene, t) {
  const enter = ease(t, 0, 2.6)
  glow(c, 720, 510, 390, 61, '#f6ce835e')
  if (scene === 'final') {
    balance(c, t)
  } else if (scene === 'solo') {
    c.save()
    c.translate(720, 308)
    c.rotate(0.034 * t)
    rays(c, 180, 108, 180, '#ffe6ada1')
    c.restore()
    glow(c, 720, 308, 300, 297, '#e6c18291')
    glow(c, 720, 527, 204, 30, '#050719ee')
    card(c, 'observe', 720, 323 - enter * 17 + 5 * cos(t * 1.9), 0.78 + enter * 0.15, -0.15 * (1 - enter), PI * (1 - enter), 1, ease(t, 2.6, 4.6))
    star(c, 610, 131, 29 * enter)
  } else if (scene === 'draft') {
    for (const i of [-2, 2, -1, 1, 0]) {
      const deal = ease(t, Math.abs(i) * 0.22, 2.1 + Math.abs(i) * 0.22)
      const choose = i === 1 ? ease(t, 2.5, 4.4) : 0
      const x = 720 + 181 * i * deal
      const y = 352 + (i * i * 8 - 109 * choose) * deal
      glow(c, x, y + 158, 136, 25, '#020514dd')
      if (choose) glow(c, x, y, 204, 214, '#ffdc9099')
      card(c, i === 1 ? 'trust' : 'back', x, y, 0.69, i * deal * 0.145, PI * (1 - choose), 1, i === 1 ? ease(t, 4.4, 5.9) : 0)
    }
  } else if (scene === 'team') {
    furniture(c, 1, 0.95, 0)
    for (const i of [-1, 1]) {
      c.save()
      c.translate(720, 0)
      c.scale(i, 1)
      path(c, 'M0 178Q80 64 263 194', null, '#f4d394bd', 1.5)
      for (let j = 0; j <= 6; j++) {
        const a = j / 6, k = 1 - a
        const x = 160 * a * k + 263 * a * a, y = 178 * k * k + 128 * a * k + 194 * a * a
        star(c, x, y, (6 + 6 * (j % 2)) * ease(t, (6 - j) * 0.3, (6 - j) * 0.3 + 0.8), gold)
      }
      c.restore()
    }
    glow(c, 720, 250, 194, 196, '#ffd98f96')
    card(c, 'trust', 720, 317 - enter * 53, 0.45, 0, PI * (1 - enter))
  }
}

// The lobby dial opens behind the three cards, then frames each name on the podium.
function dial(c, t, opening, opacity) {
  const face = plate('dial', 680, 680, (ctx) => {
    ctx.translate(340, 340)
    oval(ctx, 0, 0, 305, 305, null, gold, 2)
    oval(ctx, 0, 0, 316, 316, null, gold, 1)
    rays(ctx, 180, 267, 26, ivory)
    for (let i = 0; i < 12; i++) {
      path(ctx, 'M0 -334L8 -308 0 -277 -8 -308Z', blue, gold, 1.8)
      star(ctx, 0, -306, 12, gold)
      ctx.rotate(turn / 12)
    }
  })
  c.save()
  c.translate(720, 316)
  c.rotate(t * .048)
  const radius = 310 + 132 * opening
  c.globalAlpha = opacity
  c.drawImage(face, -radius, -radius, 2 * radius, 2 * radius)
  c.restore()
}

function flecks(c, t, award) {
  c.save()
  for (let i = 1; i <= (award ? 147 : 97); i++) {
    const drift = 18 * sin(0.45 * t + i)
    const x = (i * i * 23.21) % 1434 + drift
    const speed = award ? 37 + i % 42 : -8 - i % 9
    const y = (10000 + i * 151.4 + speed * t) % 810 - 24
    c.globalAlpha = (0.46 + 0.42 * cos(t * 1.4 + i * 1.7)) * (award && Math.abs(x - 720) < 357 ? 0.2 : 1)
    c.fillStyle = i % 4 ? gold : ivory
    if (award) {
      c.save()
      c.translate(x, y)
      c.rotate(i + t)
      c.fillRect(-4, -2, 10 + i % 4, 6 * cos(i + t * 2))
      c.restore()
    } else if (i % 9 === 0) star(c, x, y, 4 + i % 6)
    else oval(c, x, y, 0.7 + i % 3 / 2, 0.7 + i % 3 / 2, c.fillStyle)
  }
  c.restore()
}

export function drawStage(canvas, scene, elapsed, duration, reduced) {
  const c = canvas.getContext('2d')
  const intro = scene === 'intro', award = scene === 'podium'
  const seconds = intro || award ? duration : 7
  let t = Math.min(1, Math.max(0, elapsed / duration)) * seconds
  if (reduced) {
    if (intro) t = t >= titleAt ? 24 : t >= 19.6 ? 21 : t >= turns[2] ? 18 : t >= turns[1] ? 15 : t >= turns[0] ? 13 : t >= 7.4 ? 9 : 4
    else t = award && t >= closingAt ? (t >= inviteAt ? 24 : 18) : 6
  }
  c.save()
  c.resetTransform()
  c.globalAlpha = 1
  c.globalCompositeOperation = 'source-over'
  c.drawImage(plate('hall', 1440, 810, hall), 0, 0)
  const title = intro ? ease(t, 21, titleAt) : 0
  const sharing = intro ? ease(t, 5, 8) : 1
  const sweep = sin(0.61 * t) * 56
  const distance = award ? 472 : 185 * sharing + 252 * title
  const light = intro ? 0.13 + ease(t, 0, 3) * 0.87 : 1
  spotlight(c, 355 + sweep, 720 - distance + sweep, 274, light * (award ? 0.6 : 0.84))
  spotlight(c, 1085 + sweep, 720 + distance + sweep, 234, light * (award ? 0.6 : 1))
  c.save()
  c.globalAlpha = award ? 0.63 : intro ? 0.14 + 0.66 * (1 - light) + 0.45 * title : 0.24
  c.fillStyle = '#030919'
  c.fillRect(0, 0, 1440, 810)
  c.restore()
  sky(c, reduced ? 4 : elapsed, award)
  if (award) {
    dial(c, t, ease(t, 3, 7), .38)
  } else if (intro) {
    const show = ease(t, 9, 12) - ease(t, 18, 20) + ease(t, 21.5, titleAt)
    dial(c, t, ease(t, 8, 17), show * .58)
  }
  if (intro) {
    if (t < titleAt) invitation(c, t)
    if (t >= titleAt - .45) badge(c, t)
  } else if (award) {
    if (t >= closingAt) closing(c, t, reduced)
  } else interlude(c, scene, t)
  flecks(c, t, award)
  c.fillStyle = gradient(c, 0, 493, 0, 808, '#050c1b00', '#050c1b78', '#050c1bea', '#050c1b')
  c.fillRect(0, 493, 1440, 317)
  c.restore()
}
