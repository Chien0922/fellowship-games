// JPEG thumbnails exist only in the host tab and the phone that took them.
// Neither room JSON nor player snapshots include this cache.
const photos = new Map()
let mine

export function rememberPhoto(name, data) {
  if (typeof data === 'string' && data.length < 24000 && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(data))
    photos.set(name, data)
}
export function clearPhotos() {
  photos.clear()
  mine = undefined
}
export function portrait() { return mine }
export function showPhotos(root, self = '') {
  for (const node of root.querySelectorAll('.named')) {
    const name = node.title || node.textContent.trim()
    const url = self && (node.classList.contains('face') || name === self) ? mine?.src : photos.get(name)
    if (url) node.style.setProperty('--photo', 'url("' + url + '")')
  }
}
export function pickPhoto(form, en, warn) {
  const preview = () => {
    const el = form.querySelector('#face')
    form.classList.toggle('has-photo', !!mine)
    if (mine) el.style.setProperty('--photo', 'url("' + mine.src + '")')
    else el.style.removeProperty('--photo')
  }
  preview()
  for (const input of form.querySelectorAll('[data-photo]')) {
    form.querySelector('[data-pick="' + input.id + '"]').onclick = () => input.click()
    input.onchange = async () => {
      const file = input.files[0]
      input.value = ''
      if (!file) return
      if (file.size > 25000000 || !/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type))
        return warn(en ? 'Select a photo under 25 MB.' : '請選擇 25 MB 以內的照片。')
      const image = new Image()
      image.src = URL.createObjectURL(file)
      try {
        await image.decode()
        if (!form.isConnected) return
        const modal = document.createElement('dialog')
        modal.className = 'crop'
        modal.innerHTML = '<h2>' + (en ? 'Position your photo' : '拖曳調整頭貼') +
          '</h2><canvas width="256" height="256"></canvas><input type="range" min="1" max="3" step=".02" value="1" aria-label="Zoom">' +
          '<button type="button" class="retake">' + (en ? 'Choose again' : input.id === 'selfie' ? '重新拍照' : '重新選擇') + '</button>' +
          '<nav><button>' + (en ? 'Cancel' : '取消') + '</button><button class="cta">' + (en ? 'Use photo' : '使用照片') + '</button></nav>'
        document.body.append(modal)
        const canvas = modal.querySelector('canvas'), range = modal.querySelector('input')
        const ctx = canvas.getContext('2d')
        let x = 0, y = 0, prev
        function repaint() {
          const scale = 256 * Number(range.value) / Math.min(image.width, image.height)
          const w = image.width * scale, h = image.height * scale
          x = Math.max(256 - w, Math.min(0, x))
          y = Math.max(256 - h, Math.min(0, y))
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, 256, 256)
          ctx.drawImage(image, x, y, w, h)
        }
        range.oninput = () => {
          const scale = 256 * Number(range.value) / Math.min(image.width, image.height)
          x = (256 - image.width * scale) / 2
          y = (256 - image.height * scale) / 2
          repaint()
        }
        range.oninput()
        canvas.onpointerdown = e => {
          canvas.setPointerCapture(e.pointerId)
          prev = e
        }
        canvas.onpointermove = e => {
          if (!prev || e.pointerId !== prev.pointerId) return
          x += (e.clientX - prev.clientX) * 256 / canvas.clientWidth
          y += (e.clientY - prev.clientY) * 256 / canvas.clientHeight
          prev = e
          repaint()
        }
        canvas.onlostpointercapture = () => { prev = null }
        modal.querySelector('.retake').onclick = () => { modal.close(); input.click() }
        modal.querySelector('nav button').onclick = () => modal.close()
        modal.querySelector('.cta').onclick = async () => {
          const thumb = document.createElement('canvas')
          thumb.width = thumb.height = 128
          thumb.getContext('2d').drawImage(canvas, 0, 0, 128, 128)
          const result = new Image()
          result.src = thumb.toDataURL('image/jpeg', .76)
          await result.decode()
          if (!modal.open) return
          mine = result
          preview()
          modal.close()
          warn()
        }
        modal.onclose = () => modal.remove()
        modal.showModal()
      } catch (err) {
        console.warn('Photo', err.name)
        warn(en ? 'Cannot read this image. Choose another.' : '無法讀取照片，請換一張試試。')
      } finally { URL.revokeObjectURL(image.src) }
    }
  }
}
