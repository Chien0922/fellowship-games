import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { seatRecovery } from '../src/recovery.js'

function setup(t) {
  const player = { online: false }
  const manager = seatRecovery(p => !p.online && !p.left)
  function request() {
    const c = new EventEmitter()
    c.open = true
    c.send = data => { c.message = data }
    t.after(() => c.emit('close'))
    manager.request(c, player, reason => { c.error = reason }, () => { c.approved = true })
    return c
  }
  return { player, request, decide: digits => manager.decide(player, digits) }
}

test('同席多份申請只准一人，消耗後無法再用，配對資料不寫入玩家', t => {
  const { player, request, decide } = setup(t)
  const a = request(), b = request()
  assert.match(a.message.digits, /^\d{6}$/)
  assert.notEqual(a.message.digits, b.message.digits)
  assert.deepEqual(Object.keys(a.message).sort(), ['digits', 'phase', 'ttl'])
  assert.deepEqual(player, { online: false })
  decide(b.message.digits)
  assert.equal(b.approved, true)
  assert.equal(a.error, 'UNAVAILABLE')
  decide(a.message.digits)
  assert.equal(a.approved, undefined)
})

test('主持人拒絕、錯碼三次及玩家取消均不可回座', t => {
  const { request, decide } = setup(t)
  for (const action of ['reject', 'mistakes', 'cancel']) {
    const c = request()
    if (action === 'reject') decide(null)
    else if (action === 'cancel') c.emit('close')
    else for (let i = 0; i < 3; i++) decide(c.message.digits === '000000' ? '111111' : '000000')
    if (action !== 'cancel') assert.equal(c.error, 'DENIED')
    decide(c.message.digits)
    assert.equal(c.approved, undefined)
  }
})

test('原席上線、被排除及主持人休眠至過期，核准當下重新判定', t => {
  const { player, request, decide } = setup(t)
  for (const key of ['online', 'left']) {
    const c = request()
    player[key] = true
    decide(c.message.digits)
    assert.equal(c.approved, undefined)
    assert.equal(c.error, 'UNAVAILABLE')
    player[key] = false
  }
  const c = request()
  const deadline = Date.now() + 90000
  t.mock.method(Date, 'now', () => deadline)
  decide(c.message.digits)
  assert.equal(c.approved, undefined)
  assert.equal(c.error, 'EXPIRED')
})

test('同席每分鐘最多四次，斷線不能重置配額', t => {
  const { request } = setup(t)
  for (let i = 0; i < 4; i++) request().emit('close')
  assert.equal(request().error, 'BUSY')
  const later = Date.now() + 60001
  t.mock.method(Date, 'now', () => later)
  assert.equal(request().message.phase, 'pairing')
})
