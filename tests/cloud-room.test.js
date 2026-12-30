import { test } from 'node:test'
import assert from 'node:assert/strict'
import gateway, { NightRoom } from '../relay/worker.js'
import { Room } from '../relay/room.js'

const socket = () => ({
  events: [],
  send(data) { this.events.push(JSON.parse(data)) },
  close(code) { this.closed = code },
})
function session() {
  const room = new Room(), host = socket(), first = socket(), second = socket()
  room.attach(host, true)
  for (const guest of [first, second]) {
    room.attach(guest)
    room.receive(guest, '["join",1]')
  }
  return {room, host, first, second}
}

test('路由由房間核發，玩家不能指定別人的來源或看見別人的回座資訊', () => {
  const {room, host, first, second} = session()
  const initial = host.events.length
  room.receive(second, '["data",1,{"kind":"hello"}]')
  room.receive(second, '["leave",1]')
  assert.equal(host.events.length, initial)
  room.receive(host, '["data",1,{"phase":"seat"}]')
  assert.equal(first.events.at(-1)[2].phase, 'seat')
  assert.equal(second.events.length, 2)
  room.receive(first, '["data",1,{"kind":"submit"}]')
  assert.equal(host.events.at(-1)[2].kind, 'submit')
})
test('重連和重整後舊路由失效，不能再送件或取得新畫面', () => {
  const {room, host, first} = session()
  const replacement = socket()
  room.attach(replacement, true)
  assert.equal(host.closed, 4001)
  assert.equal(room.routes.size, 0)
  room.receive(first, '["join",1]')
  assert.equal(first.route, 3)
  const before = first.events.length
  room.receive(host, '["data",3,{"x":1}]')
  room.receive(replacement, '["data",1,{"x":1}]')
  assert.equal(first.events.length, before)
  room.detach(replacement)
  room.receive(first, '["join",1]')
  assert.deepEqual(first.events.at(-1), ['away', 1])
})
test('限制過大訊息、錯誤 JSON 及連發，其他玩家路由照常', () => {
  const {room, first, second} = session()
  room.receive(first, 'x'.repeat(262145))
  assert.equal(first.closed,4003)
  room.receive(second, '{')
  assert.equal(second.closed,4005)
  const guest = socket()
  room.attach(guest)
  for (let i = 0; i < 33; i++) room.receive(guest, '["ping"]')
  assert.equal(guest.closed,4004)
})
test('正式房間只接受指定網頁的升級請求，房號不帶憑證', async () => {
  const request = (path, origin) => new Request('https://example.org/v1/' + path, { headers: { Origin: origin } })
  for (const [path, origin, status] of [
    ['ABC234?token=x', 'https://chien0922.github.io', 404],
    ['ABC234', 'https://example.org', 403],
    ['ABC234', 'http://localhost:4257', 403],
    ['ABC234', 'https://chien0922.github.io', 426],
  ]) assert.equal((await gateway.fetch(request(path,origin), {})).status, status)
})
test('房間到期清除主持驗證資料，仍在主持時續期', async () => {
  let cleared = 0, renewed = 0
  const storage = { get: () => 'owner', setAlarm: () => renewed++, deleteAll: () => cleared++ }
  const obj = new NightRoom({storage, blockConcurrencyWhile: fn => fn()})
  const h = socket()
  obj.room.attach(h, true)
  await obj.alarm()
  assert.equal(renewed, 1)
  assert.equal(cleared, 0)
  obj.room.detach(h)
  await obj.alarm()
  assert.equal(cleared, 1)
})
test('既有房間的最大合法畫作可以傳到主持端', () => {
  const {room, first, host} = session()
  const drawing = Array.from({length:80}, () => Array(220).fill([500, 500]))
  room.receive(first, JSON.stringify(['data', first.route, { type:'submit', value:drawing }]))
  assert.equal(first.closed, undefined)
  assert.equal(host.events.at(-1)[2].value.length, 80)
})
