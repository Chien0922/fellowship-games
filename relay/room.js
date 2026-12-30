// One room per instance. Sockets, roles and routing IDs never come from a player payload.
export const roomPath = /^\/v1\/([A-Z2-9]{6})$/
export const hostKey = /^[0-9a-f]{32}$/
export class Room {
  host = null
  guests = new Set()
  routes = new Map()
  next = 0

  attach(socket, host = false) {
    if (host) {
      if (this.host) {
        const previous = this.host
        this.detach(previous)
        previous.close(4001, 'replaced')
      }
      this.host = socket
    } else {
      if (this.guests.size >= 88) return socket.close(4002, 'full')
      this.guests.add(socket)
    }
    socket.send('["ready"]')
  }

  unlink(guest) {
    if (!guest.route) return
    const id = guest.route
    this.routes.delete(id)
    guest.route = null
    this.host?.send(JSON.stringify(['leave', id]))
    if (this.guests.has(guest)) guest.send(JSON.stringify(['leave', id]))
  }

  detach(socket) {
    if (socket === this.host) {
      this.host = null
      for (const guest of this.routes.values()) this.unlink(guest)
    } else if (this.guests.delete(socket)) this.unlink(socket)
  }

  receive(socket, raw) {
    const host = socket === this.host
    if (!host && !this.guests.has(socket)) return
    if (typeof raw !== 'string' || raw.length > (host ? 524288 : 262144)) return socket.close(4003, 'size')
    const now = Date.now()
    if (!socket.until || now >= socket.until) {
      socket.until = now + 1000
      socket.left = host ? 1500 : 32
    }
    if (--socket.left < 0) return socket.close(4004, 'rate')
    if (raw === '["ping"]') return socket.send('["pong"]')
    let packet
    try { packet = JSON.parse(raw) } catch { return socket.close(4005, 'json') }
    if (!Array.isArray(packet)) return socket.close(4005, 'frame')
    const [kind, id, data] = packet
    if (!host && kind === 'join' && Number.isSafeInteger(id)) {
      this.unlink(socket)
      if (!this.host) return socket.send(JSON.stringify(['away', id]))
      socket.route = ++this.next
      this.routes.set(socket.route, socket)
      const joined = JSON.stringify(['joined', socket.route, id])
      this.host.send(joined)
      socket.send(joined)
      return
    }
    const guest = host ? this.routes.get(id) : socket
    if (!guest || !guest.route || guest.route !== id) return
    if (kind === 'leave') this.unlink(guest)
    if (kind === 'data' && data && typeof data === 'object')
      (host ? guest : this.host)?.send(JSON.stringify(['data', id, data]))
  }
}
