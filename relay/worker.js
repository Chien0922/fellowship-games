import { Room, hostKey, roomPath } from './room.js'

const lifetime = 4 * 60 * 60 * 1000
export default {
  fetch(request, env) {
    const url = new URL(request.url)
    const match = roomPath.exec(url.pathname)
    if (!match || request.method !== 'GET' || url.search) return new Response(null, { status: 404 })
    const origin = request.headers.get('Origin')
    const local = url.hostname === '127.0.0.1' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
    if (!local && origin !== 'https://chien0922.github.io') return new Response(null, { status: 403 })
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 })
    return env.ROOMS.getByName(match[1]).fetch(request)
  },
}

export class NightRoom {
  constructor(ctx) {
    this.ctx = ctx
    this.room = new Room()
    ctx.blockConcurrencyWhile(async () => {
      this.owner = await ctx.storage.get('owner')
    })
  }

  async alarm() {
    if (this.room.host) return this.ctx.storage.setAlarm(Date.now() + lifetime)
    this.owner = undefined
    await this.ctx.storage.deleteAll()
  }

  fetch() {
    const [client, ws] = Object.values(new WebSocketPair())
    ws.accept()
    let state = 'new', last = Date.now(), action = last
    const idle = setInterval(() => {
      const now = Date.now()
      if (now - last > 45000) socket.close(4010, 'silent')
      else if (this.room.host === socket && now - action > 2 * 60 * 60 * 1000) socket.close(4009, 'idle')
    }, 15000)
    const socket = {
      send: (message) => { if (ws.readyState === 1) ws.send(message) },
      close: (code, reason) => {
        if (ws.readyState === 1) ws.close(code, reason)
        release()
      },
    }
    const timer = setTimeout(() => socket.close(4006, 'timeout'), 10000)
    const release = () => {
      clearTimeout(timer)
      clearInterval(idle)
      state = 'closed'
      this.room.detach(socket)
    }
    ws.addEventListener('close', release)
    ws.addEventListener('error', release)
    ws.addEventListener('message', async ({ data }) => {
      if (state === 'active') {
        last = Date.now()
        if (data === '["active"]' && this.room.host === socket) action = last
        return this.room.receive(socket, data)
      }
      if (state !== 'new' || typeof data !== 'string' || data.length > 64) return socket.close(4005, 'login')
      if (data === '["guest"]') {
        if (!this.owner) return socket.close(4007, 'unavailable')
        state = 'active'
        clearTimeout(timer)
        return this.room.attach(socket)
      }
      let frame
      try { frame = JSON.parse(data) } catch { return socket.close(4005, 'login') }
      if (!Array.isArray(frame) || frame[0] !== 'host' || typeof frame[1] !== 'string' || !hostKey.test(frame[1]))
        return socket.close(4005, 'login')
      state = 'checking'
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(frame[1]))
      const owner = btoa(String.fromCharCode(...new Uint8Array(digest)))
      await this.ctx.blockConcurrencyWhile(async () => {
        if (state !== 'checking') return
        if (this.owner && this.owner !== owner) return socket.close(4008, 'reserved')
        // Only the host fingerprint persists. No roster, seat tokens, messages or scores.
        if (!this.owner) await this.ctx.storage.put('owner', owner)
        this.owner = owner
        await this.ctx.storage.setAlarm(Date.now() + lifetime)
        clearTimeout(timer)
        state = 'active'
        this.room.attach(socket, true)
      })
    })
    return new Response(null, { status: 101, webSocket: client })
  }
}
