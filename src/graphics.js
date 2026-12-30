export function picture(canvas, lines, editable) {
  const ctx = canvas.getContext('2d')
  function redraw() {
    ctx.clearRect(0, 0, 500, 500)
    ctx.strokeStyle = '#143f38'
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const line of lines) {
      ctx.beginPath()
      ctx.moveTo(line[0][0], line[0][1])
      for (const p of line) ctx.lineTo(...p)
      ctx.stroke()
    }
  }
  redraw()
  if (!editable) return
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
    lines.push([])
    plot(e)
  }
  canvas.onpointermove = plot
  canvas.onlostpointercapture = () => {
    active = null
  }
  const wipe = document.querySelector('#wipe')
  if (wipe)
    wipe.onclick = () => {
      active = null
      lines.length = 0
      redraw()
      document.querySelector('#submit').disabled = true
    }
  document.querySelector('#undo').onclick = () => {
    active = null
    lines.pop()
    redraw()
    document.querySelector('#submit').disabled = !lines.length
  }
}
export function cubes(canvas, heights, elapsed, split = 0) {
  // Orthographic projection. Sort by depth, then draw the two outward faces and top.
  const c = canvas.getContext('2d'),
    a = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0.6 + (Math.floor(elapsed / 3) % 4) * (Math.PI / 2)
      : 0.55 + elapsed * 0.24
  const separation = split && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : split
  const gap = 20 * (1 - (1 - separation) ** 3)
  const x = Math.cos(a),
    y = Math.sin(a)
  let layer = 0
  const project = ([u, v, h]) => [340 + 100 * (u * x - v * y), 465 + 38 * (u * y + v * x) - 70 * h + (2 - layer) * gap]
  function face(color, points) {
    c.beginPath()
    for (const point of points) c.lineTo(...project(point))
    c.closePath()
    c.fillStyle = color
    c.fill()
    c.stroke()
  }
  c.clearRect(0, 0, 680, 680)
  c.lineWidth = 3
  c.strokeStyle = '#091327'
  const blocks = []
  const side = Math.sqrt(heights.length)
  heights.forEach((n, i) => {
    for (let h = 0; h < n; h++) blocks.push([(i % side) - side / 2, Math.floor(i / side) - side / 2, h])
  })
  blocks.sort(([u, v, h], [s, t, k]) => h - k || (u - s) * y + (v - t) * x)
  for (const [u, v, h] of blocks) {
    const r = u + Number(y > 0),
      s = v + Number(x > 0)
    layer = h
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
    face(h % 2 && split ? '#ffdc93' : '#fff8e9', [
      [u, v, h + 1],
      [u + 1, v, h + 1],
      [u + 1, v + 1, h + 1],
      [u, v + 1, h + 1],
    ])
  }
}
export const images = new Map()
export function prepare(ids) {
  return Promise.all(
    ids.map(
      (id) =>
        new Promise((resolve, reject) => {
          const img = new Image()
          const guard = setTimeout(() => reject(Error('image timeout')), 12000)
          img.onload = () => {
            clearTimeout(guard)
            images.set(id, img)
            resolve()
          }
          img.onerror = () => {
            clearTimeout(guard)
            reject(Error('art ' + id))
          }
          img.src = './art/' + id + '.jpg'
        }),
    ),
  )
}
export function pixel(id, tier) {
  const img = images.get(id),
    canvas = document.createElement('canvas')
  canvas.width = [8, 12, 20, 32, 48, 80, 128, img.width][tier]
  canvas.height = Math.max(1, Math.round((canvas.width * img.height) / img.width))
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas
}
