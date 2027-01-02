export const palette = ['#102239','#89512a','#e63245','#ff8318','#ffd51b','#15934f','#166ee8','#893ada','#fff']
export function drawingTools(en, d) {
  const labels = (en ? 'Black Brown Red Orange Yellow Green Blue Purple White' : '黑 棕 紅 橘 黃 綠 藍 紫 白').split(' ')
  const tool = (type, value, label, body, selected) =>
    '<button type="button" data-' + type + '="' + value + '" aria-label="' + label + '" aria-pressed="' + selected + '">' + body + '</button>'
  return '<div class="paintbox"><div>' + palette.map((color, i) => tool('ink', i, labels[i],
    '<i style="background:' + color + '"></i>', (d.ink ?? 0) === i)).join('') +
    '</div><div>' + [4, 9, 18].map((v,i) => tool('width', v, (en ? ['Thin','Medium','Thick'] : ['細','中','粗'])[i],
      '<i style="height:' + v + 'px;width:' + v + 'px"></i>', (d.width ?? 9) === v)).join('') +
    tool('ink', 9, en ? 'Eraser' : '橡皮擦', en ? 'Erase' : '橡皮擦', d.ink === 9) + '</div></div>'
}
export function picture(canvas, lines, editable, coloured = false, d = {}) {
  const ctx = canvas.getContext('2d')
  function redraw() {
    ctx.clearRect(0, 0, 500, 500)
    ctx.strokeStyle = '#143f38'
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const line of lines) {
      const first = Number(coloured)
      if (coloured) {
        const [ink, width] = line[0]
        ctx.globalCompositeOperation = ink === 9 ? 'destination-out' : 'source-over'
        ctx.strokeStyle = palette[ink] ?? '#000'
        ctx.lineWidth = ink === 9 ? Math.max(22, width * 2) : width
      }
      ctx.beginPath()
      const [x, y] = line[first]
      ctx.moveTo(x, y)
      ctx.lineTo(x + .01, y)
      for (let i = first + 1; i < line.length; i++) ctx.lineTo(...line[i])
      ctx.stroke()
    }
  }
  redraw()
  if (!editable) return
  if (coloured) for (const key of ['ink', 'width']) {
    const buttons = document.querySelectorAll('.paintbox [data-' + key + ']')
    for (const b of buttons) b.onclick = () => {
      d[key] = Number(b.dataset[key])
      for (const el of buttons) el.setAttribute('aria-pressed', String(el === b))
    }
  }
  let active
  const plot = (e) => {
    if (active !== e.pointerId || lines.at(-1).length >= 220) return
    const rect = canvas.getBoundingClientRect()
    const point = (n) => Math.min(500, Math.max(0, Math.round((n * 500) / rect.width)))
    lines.at(-1).push([point(e.clientX - rect.left), point(e.clientY - rect.top)])
    redraw()
    document.querySelector('#submit').disabled = false
  }
  canvas.onpointerdown = (e) => {
    if (active != null || lines.length >= 80) return
    active = e.pointerId
    canvas.setPointerCapture(active)
    lines.push(coloured ? [[d.ink ?? 0, d.width ?? 9]] : [])
    plot(e)
  }
  canvas.onpointermove = plot
  canvas.onlostpointercapture = () => {
    active = null
  }
  const wipe = document.querySelector('#wipe')
  if (wipe) {
    const label = wipe.textContent
    let pending
    wipe.onclick = () => {
      if (!lines.length) return
      if (!pending) {
        wipe.textContent = document.documentElement.lang === 'en' ? 'Tap to clear' : '再按一次清除'
        pending = setTimeout(() => { pending = null; wipe.textContent = label }, 2200)
        return
      }
      clearTimeout(pending)
      pending = null
      wipe.textContent = label
      active = null
      lines.length = 0
      redraw()
      document.querySelector('#submit').disabled = true
    }
  }
  document.querySelector('#undo').onclick = () => {
    active = null
    lines.pop()
    redraw()
    document.querySelector('#submit').disabled = !lines.length
  }
}
// Decouple the reveal from the answer clock. Slide intact layers onto a counting mat.
export function peel(canvas, heights, elapsed, ms) {
  const count = Math.max(...heights)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const step = reduced ? count : Math.min(count, Math.floor((ms - 1200) / 1000))
  if (canvas.dataset.step !== String(step)) {
    canvas.dataset.step = step
    const rows = document.getElementById('layers')
    const terms = []
    rows.replaceChildren()
    for (let i = 0; i <= Math.min(step, count - 1); i++) {
      const n = heights.filter(h => h > i).length
      terms.push(n)
      const label = document.createElement('li')
      label.textContent = '第 ' + (i + 1) + ' 層　' + n + ' 顆'
      label.dataset.sum = '累計 ' + terms.reduce((sum, value) => sum + value, 0)
      if (step === i) label.className = 'counting'
      rows.append(label)
    }
    const total = heights.reduce((a,b) => a+b, 0)
    document.getElementById('total-cubes').textContent = terms.length < count
      ? '共 ' + total + ' 顆' : terms.join(' + ') + ' = ' + total
  }
  const progress = reduced ? 1 : 1 - Math.pow(1 - Math.min(1, ms / 1100), 3)
  cubes(canvas, heights, elapsed, 0, { progress, step, count })
}

export function cubes(canvas, heights, elapsed, split = 0, reveal, orbit = false) {
  // Orthographic projection. Sort by depth, then draw the two outward faces and top.
  const c = canvas.getContext('2d'),
    a = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0.6 + (Math.floor(elapsed / 3) % 4) * (Math.PI / 2)
      : 0.55 + elapsed * (orbit || reveal ? .34 : .24)
  const separation = split && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : split
  const gap = 20 * (1 - (1 - separation) ** 3)
  const progress = reveal?.progress ?? 0
  const angle = a + (Math.round((a - .56) / (2 * Math.PI)) * 2 * Math.PI + .56 - a) * progress
  const x = Math.cos(angle), y = Math.sin(angle)
  // Lift the camera regularly to show inner columns without ever hiding the board.
  const lift = (orbit || reveal) && !matchMedia('(prefers-reduced-motion: reduce)').matches
    ? (.5 - .5 * Math.cos(elapsed * .72)) ** 2 * (1 - progress) : 0
  let layer = 0
  const rows = Math.ceil((reveal?.count ?? 1) / 2)
  const height = 670 / rows
  const compact = heights.length === 4
  const scale = compact ? 1.25 : Math.min(.68, height / 352)
  const project = ([u, v, h]) => {
    const dx = 100 * (u * x - v * y), dy = 38 * (u * y + v * x)
    const px = canvas.width / 2 + dx
    const py = 465 - 75 * lift + dy * (1 + .98 * lift) - (70 - 36 * lift) * h + (2 - layer) * gap
    if (!reveal) return [px, py]
    const tx = 215 + (layer % 2) * 430 + dx * scale
    const ty = 20 + (Math.floor(layer / 2) + .5) * height + (dy - 70 * (h - layer - .5)) * scale
    return [px + (tx - px) * progress, py + (ty - py) * progress]
  }
  function face(color, points) {
    c.beginPath()
    for (const point of points) c.lineTo(...project(point))
    c.closePath()
    c.fillStyle = color
    c.fill()
    c.stroke()
  }
  c.clearRect(0, 0, canvas.width, canvas.height)
  c.lineWidth = 3
  c.strokeStyle = '#091327'
  const blocks = []
  const side = Math.sqrt(heights.length)
  heights.forEach((n, i) => {
    for (let h = 0; h < n; h++) blocks.push([(i % side) - side / 2, Math.floor(i / side) - side / 2, h])
  })
  blocks.sort(([u, v, h], [s, t, k]) => h - k || (u - s) * y + (v - t) * x)
  let serial = 0
  for (const [u, v, h] of blocks) {
    const r = u + Number(y > 0),
      s = v + Number(x > 0)
    if (layer !== h) serial = 0
    layer = h
    if (reveal) {
      c.globalAlpha = reveal.step >= 0 && h > reveal.step ? .27 : 1
      c.lineWidth = 3 - 1.5 * progress
    }
    const blue = Math.round(117 + 29 * Math.abs(x))
    face('rgb(' + (blue - 40) + ',' + blue + ',182)', [
      [r, v, h],
      [r, v + 1, h],
      [r, v + 1, h + 1],
      [r, v, h + 1],
    ])
    face('rgb(219,' + Math.round(146 + 39 * Math.abs(y)) + ',88)', [
      [u, s, h],
      [u + 1, s, h],
      [u + 1, s, h + 1],
      [u, s, h + 1],
    ])
    face(reveal?.step === h ? '#ffcc59' : h % 2 && split ? '#ffdc93' : '#fff8e9', [
      [u, v, h + 1],
      [u + 1, v, h + 1],
      [u + 1, v + 1, h + 1],
      [u, v + 1, h + 1],
    ])
    if (reveal && progress === 1 && h <= reveal.step) {
      const [tx,ty] = project([u+.5,v+.5,h+1])
      c.fillStyle = '#102342'
      c.font = '900 ' + (compact ? 36 : 20) + 'px "Noto Sans TC Variable", sans-serif'
      c.textAlign = 'center'
      c.fillText(++serial, tx, ty+6)
    }
  }
  c.globalAlpha = 1
  c.textAlign = 'left'
  if (reveal && progress === 1) {
    c.font = '800 30px "Noto Sans TC Variable", sans-serif'
    for (let i = 0; i < reveal.count; i++) {
      c.fillStyle = i === reveal.step ? '#ffd971' : '#bdcde5'
      c.fillText('0' + (i + 1), 24 + (i % 2) * 430, (compact ? 205 : 56) + Math.floor(i / 2) * height)
    }
  }
}
export const images = new Map()
export async function loadScene(id, signal) {
  const response = await fetch('./art/' + id + '.jpg?v=0.24.0', { signal })
  if (!response.ok) throw Error('Scene unavailable')
  const img = new Image()
  img.src = URL.createObjectURL(await response.blob())
  try {
    await img.decode()
    images.set(id, img)
  } finally {
    URL.revokeObjectURL(img.src)
  }
}
export function pixel(id, tier) {
  const img = images.get(id),
    canvas = document.createElement('canvas')
  canvas.width = [8, 12, 20, 32, 48, 80, 128, img.width][tier]
  canvas.height = Math.max(1, Math.round((canvas.width * img.height) / img.width))
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}
