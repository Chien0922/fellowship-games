// Local signaling only. The actual PeerJS data channels still use browser WebRTC.
import assert from 'node:assert/strict'
const sockets = new Map()
let opened = 0
export const socketCount = () => opened
export const onlinePeers = () => sockets.size

export async function simulateSignaling(page, failures = 0) {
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
      ws.onClose(() => sockets.delete(src))
      ws.onMessage((data) => {
        const packet = JSON.parse(data)
        if (packet.type === 'OFFER' && !sockets.has(packet.dst))
          return ws.send(JSON.stringify({ type: 'EXPIRE', src: packet.dst }))
        if (packet.type !== 'HEARTBEAT') sockets.get(packet.dst)?.send(JSON.stringify({ ...packet, src }))
      })
      ws.send(JSON.stringify({ type: 'OPEN' }))
    },
  )
}
