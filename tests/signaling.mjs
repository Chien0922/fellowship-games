// Local signaling only. The actual PeerJS data channels still use browser WebRTC.
import assert from 'node:assert/strict'
const sockets = new Map()
let opened = 0
export const socketCount = () => opened
export const onlinePeers = () => sockets.size

export async function simulateSignaling(page, failures = 0, offerFault) {
  await page.routeWebSocket(
    (url) => url.hostname === '0.peerjs.com',
    (ws) => {
      const src = new URL(ws.url()).searchParams.get('id')
      assert(src)
      opened++
      if (failures > 0) {
        failures--
        return ws.close()
      }
      if (sockets.has(src)) return ws.send(JSON.stringify({ type: 'ID-TAKEN' }))
      sockets.set(src, ws)
      // A browser shutdown may close the page without dispatching a route close.
      const release = () => {
        if (sockets.get(src) === ws) sockets.delete(src)
        page.off('close', release)
      }
      page.once('close', release)
      ws.onClose(release)
      ws.onMessage((data) => {
        const packet = JSON.parse(data)
        if (packet.type === 'OFFER') {
          const fault = offerFault?.(page)
          if (fault === 'drop') return
          if (fault === 'expire' || !sockets.has(packet.dst))
            return ws.send(JSON.stringify({ type: 'EXPIRE', src: packet.dst }))
        }
        if (packet.type !== 'HEARTBEAT') sockets.get(packet.dst)?.send(JSON.stringify({ ...packet, src }))
      })
      ws.send(JSON.stringify({ type: 'OPEN' }))
    },
  )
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
