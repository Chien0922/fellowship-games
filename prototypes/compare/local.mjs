import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'
import { Room, roomPath, hostKey } from '../../relay/room.js'

// Different ports give each simulated phone its own browser storage.
const local = '127.0.0.1'
const files = new URL('../../dist/', import.meta.url)
const second = pathToFileURL(process.argv[2].replace(/\/?$/, '/'))
const origins = new Set()
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.mp3':'audio/mpeg', '.txt':'text/plain' }
for (const base of [4310,4320]) for (const port of [base,base+1,base+2]) {
  origins.add('http://' + local + ':' + port)
  createServer(async (req,res) => {
    const path = req.url.split('?')[0]
    if (req.headers.host !== local + ':' + port || req.method !== 'GET' || !/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]*$/.test(path) || path.includes('..')) {
      return res.writeHead(400).end()
    }
    const file = path === '/compare' ? new URL('index.html', import.meta.url)
      : new URL(path.slice(1) || 'index.html', base === 4310 ? files : second)
    try {
      let data = await readFile(file)
      if (path === '/' && port !== base) {
        const seat = port - base
        data = data.toString().replace('</body>', `<script>
          addEventListener('DOMContentLoaded', () => {
            if (!new URLSearchParams(location.search).has('sample')) return
            const f = document.querySelector('form')
            if (f?.nick && !f.nick.value) {
              f.nick.value = '${seat === 1 ? "Mika" : "Noah"}'
              f.gender.value = '${seat === 1 ? "f" : "m"}'
              f.nick.dispatchEvent(new Event('input'))
              f.gender.dispatchEvent(new Event('change'))
            }
          })
        </script></body>`)
      }
      res.writeHead(200, {'Content-Type':mime[extname(file.pathname)] || 'application/octet-stream','Cache-Control':'no-store'})
      res.end(data)
    } catch (e) {
      if (e.code !== 'ENOENT') console.error(e.message)
      res.writeHead(404).end()
    }
  }).listen(port,local)
}
const rooms = new Map()
const relay = new WebSocketServer({host:local,port:8789,maxPayload:524288,
  verifyClient: ({origin,req}) => origins.has(origin) && roomPath.test(req.url)})
relay.on('connection',(ws,req)=>{
  const key = req.url
  let room
  const timer = setTimeout(()=>ws.close(4005),6000)
  ws.on('error',error=>console.error(error.message))
  ws.on('close',()=>{
    clearTimeout(timer)
    room?.detach(ws)
    if (room && !room.host && !room.guests.size) {
      setTimeout(()=>{ if (!room.host && !room.guests.size && rooms.get(key)===room) rooms.delete(key) },60000).unref()
    }
  })
  ws.on('message',(bytes,binary)=>{
    if (binary) return ws.close(4003)
    const raw = bytes.toString()
    if (room) return room.receive(ws,raw)
    clearTimeout(timer)
    let frame
    try { frame=JSON.parse(raw) } catch { return ws.close(4005) }
    if (!Array.isArray(frame)) return ws.close(4005)
    const [role,id] = frame
    const host = role === 'host'
    if (host ? typeof id !== 'string' || !hostKey.test(id) : role !== 'guest') return ws.close(4005)
    const existing = rooms.get(key)
    if (!host && !existing) return ws.close(4007)
    if (host && existing && existing.owner !== id) return ws.close(4008)
    room = existing || new Room()
    if (!existing) { room.owner=id; rooms.set(key,room) }
    room.attach(ws,host)
  })
})
console.log('天選之夜  http://127.0.0.1:4310/compare')
