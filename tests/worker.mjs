// Requires wrangler dev --local --ip 127.0.0.1 --port 8789 and npm start.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
try {
  const page = await browser.newPage()
  await page.goto(process.env.BASE_URL || 'http://127.0.0.1:4173/')
  const result = await page.evaluate(async () => {
    const code = () => crypto.randomUUID().slice(0, 6).toUpperCase().replace(/[01]/g, 'Z')
    const a = code(), b = code()
    const key = () => crypto.randomUUID().replaceAll('-', '')
    const owner = key()
    const sockets = []
    function open(room, token) {
      const socket = new WebSocket('ws://127.0.0.1:8789/v1/' + room)
      sockets.push(socket)
      const log = []
      socket.onmessage = e => log.push(JSON.parse(e.data))
      socket.onclose = e => log.push(['closed', e.code])
      socket.onopen = () => socket.send(JSON.stringify(token ? ['host', token] : ['guest']))
      return {
        log, close: () => socket.close(1000),
        send: (...args) => socket.send(JSON.stringify(args)),
        async next(type) {
          for (let i = 0; i < 100 && !log.length; i++) await new Promise(resolve => setTimeout(resolve, 25))
          const event = log.shift()
          if (event?.[0] !== type) throw Error('Expected ' + type + ', got ' + event?.[0])
          return event[1]
        },
      }
    }
    try {
      const h = open(a, owner), other = open(b, key())
      await h.next('ready')
      await other.next('ready')
      const refused = await open(a, key()).next('closed')
      const guest = open(a)
      await guest.next('ready')
      guest.send('join', 1)
      const id = await guest.next('joined')
      await h.next('joined')
      guest.send('data', id, {kind:'hello'})
      await h.next('data')
      h.send('data', id, {phase:'seat'})
      await guest.next('data')
      const copy = open(a, owner)
      await copy.next('ready')
      const replaced = await h.next('closed')
      await guest.next('leave')
      guest.send('join', 1)
      await copy.next('joined')
      await guest.next('joined')
      copy.close()
      await copy.next('closed')
      await guest.next('leave')
      return [refused, replaced, other.log.length]
    } finally { for (const ws of sockets) ws.close() }
  })
  assert.deepEqual(result, [4008,4001,0])
  console.log('兩房互相隔離、拒絕冒用、雙向送達、原主持回座及舊連線退場通過')
} finally { await browser.close() }
