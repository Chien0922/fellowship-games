// One WSS connection per browser tab. A route is valid only until the next seat handshake.
class Events {
  listeners = new Map()
  on(name, fn) {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set())
    this.listeners.get(name).add(fn)
  }
  off(name, fn) { this.listeners.get(name)?.delete(fn) }
  once(name, fn) {
    const run = (arg) => { this.off(name, run); fn(arg) }
    this.on(name, run)
  }
  emit(name, value) {
    for (const fn of [...(this.listeners.get(name) || [])]) fn(value)
  }
}

class Route extends Events {
  constructor(room, id) {
    super()
    this.room = room
    this.id = id
    this.open = !!id
  }
  send(value) {
    if (this.open) this.room.write(['data', this.id, value])
  }
  close(notify = true) {
    if (this.room.pending === this) this.room.pending = null
    if (!this.open) return
    this.open = false
    this.room.routes.delete(this.id)
    if (notify) this.room.write(['leave', this.id])
    this.emit('close')
  }
}

export class Relay extends Events {
  routes = new Map()
  attempt = 0
  constructor(code, token) {
    super()
    this.code = code
    this.token = token
    this.reconnect()
  }
  write(frame) {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(frame))
  }
  connect() {
    const route = this.pending = new Route(this)
    this.write(['join', ++this.attempt])
    return route
  }
  reconnect() {
    if (this.destroyed) return
    const origin = ['localhost', '127.0.0.1'].includes(location.hostname)
      ? 'ws://127.0.0.1:8789' : 'wss://chosen-night-rooms.abc2225066.workers.dev'
    const ws = this.ws = new WebSocket(origin + '/v1/' + this.code)
    let last = Date.now()
    const check = setInterval(() => {
      if (Date.now() - last > 16000) return disconnect()
      this.write(['ping'])
    }, 5000)
    const disconnect = (event) => {
      clearInterval(check)
      if (ws !== this.ws || this.disconnected) return
      this.open = false
      this.disconnected = true
      if (this.token && [4001, 4008, 4009].includes(event?.code)) {
        this.destroyed = true
        this.emit('retired', event.code)
      }
      ws.close()
      for (const route of this.routes.values()) route.close(false)
      if (!this.destroyed) this.emit('disconnected')
    }
    this.disconnected = false
    this.disconnect = disconnect
    ws.onclose = disconnect
    ws.onopen = () => {
      if (ws === this.ws) this.write(this.token ? ['host', this.token.replaceAll('-', '')] : ['guest'])
    }
    ws.onmessage = ({ data }) => {
      if (ws !== this.ws || this.disconnected) return
      last = Date.now()
      const [kind, id, payload] = JSON.parse(data)
      if (kind === 'ready') {
        this.open = true
        this.emit('open')
      } else if (kind === 'away' && id === this.attempt) this.pending?.emit('error', { type: 'peer-unavailable' })
      else if (kind === 'joined') {
        const route = this.token ? new Route(this, id) : this.pending
        if (!route || (!this.token && payload !== this.attempt)) return this.write(['leave', id])
        this.pending = null
        route.id = id
        route.open = true
        this.routes.set(id, route)
        if (this.token) this.emit('connection', route)
        else route.emit('open')
      } else if (kind === 'leave') this.routes.get(id)?.close(false)
      else if (kind === 'data') this.routes.get(id)?.emit('data', payload)
    }
  }
  destroy() {
    this.destroyed = true
    this.disconnect()
  }
}
