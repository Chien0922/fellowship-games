// Exercise the browser's real WebSocket transport on loopback with the shipped router.
import { WebSocketServer } from 'ws'
import { once } from 'node:events'
import { Room, roomPath, hostKey } from '../relay/room.js'

export async function localRoom() {
  const rooms = new Map()
  const server = new WebSocketServer({host:'127.0.0.1', port:8789})
  await once(server,'listening')
  server.on('connection',(socket,request)=>{
    if (!roomPath.test(request.url) || !/^http:\/\/127\.0\.0\.1:\d+$/.test(request.headers.origin)) return socket.close()
    if (!rooms.has(request.url)) rooms.set(request.url,new Room())
    const room=rooms.get(request.url)
    socket.once('close',()=>room.detach(socket))
    socket.once('message',bytes=>{
      try {
        const [type,key]=JSON.parse(bytes.toString())
        if (type==='host') {
          if (!hostKey.test(key) || (room.owner && key!==room.owner)) return socket.close()
          room.owner=key
        } else if (type!=='guest') return socket.close()
        room.attach(socket,type==='host')
        socket.on('message',raw=>room.receive(socket,raw.toString()))
      } catch { socket.close(4005,'frame') }
    })
  })
  return () => {
    for (const socket of server.clients) socket.terminate()
    server.close()
  }
}
