// WebSocket fault fixture. The same route ownership rules run inside the Worker.
import { Room, roomPath } from '../relay/room.js'
const rooms = new Map(), sockets = new Set()
let opened = 0
export const socketCount = () => opened
export const onlinePeers = () => sockets.size

export async function simulateSignaling(page, failures = 0, offerFault) {
  await page.routeWebSocket((url) => roomPath.test(url.pathname), (ws) => {
    const code = new URL(ws.url()).pathname
    opened++
    if (failures-- > 0) return ws.close()
    if (!rooms.has(code)) rooms.set(code, new Room())
    const room = rooms.get(code)
    const socket = { send: (v) => ws.send(v), close: () => ws.close() }
    const release = () => {
      sockets.delete(socket)
      room.detach(socket)
      page.off('close', release)
    }
    page.once('close', release)
    ws.onClose(() => {
      release()
      return ws.close()
    })
    ws.onMessage((data) => {
      const [type, key] = JSON.parse(data)
      if (!sockets.has(socket)) {
        if (type === 'host') {
          if (room.owner && room.owner !== key) return ws.close()
          room.owner = key
        } else if (type !== 'guest') return ws.close()
        sockets.add(socket)
        return room.attach(socket, type === 'host')
      }
      if (type === 'join') {
        const fault = offerFault?.(page)
        if (fault === 'drop') return
        if (fault === 'expire') return ws.send(JSON.stringify(['away', key]))
      }
      room.receive(socket, data)
    })
  })
}

// Accept every host prompt, native or in-page, unless a test sets window.holdAsk.
export async function acceptPrompts(page) {
  page.on('dialog', (d) => d.accept())
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (!window.holdAsk) document.querySelector('#askYes')?.click()
    }).observe(document, { childList: true, subtree: true })
  })
}

// Secondary host controls sit behind the options menu, which closes after each pick.
export async function fromMenu(page, selector) {
  if (!(await page.isVisible('#menu'))) await page.click('#options')
  await page.click(selector)
}

// Walk the host to a chapter and open it. Prompts must be auto-accepted.
export async function openAt(host, kind) {
  for (let i = 0; i < 260; i++) {
    if (await host.isVisible('#stage[data-kind=' + kind + ']')) {
      // The tutorial, each practice step and the read-in all precede the active timer.
      for (let step = 0; step < 12 && await host.isVisible('#stage[data-brief=true]'); step++) await host.click('#open')
      return
    }
    await host.locator('#open, #close, #reveal, #next').click()
  }
  throw Error('never reached ' + kind)
}
