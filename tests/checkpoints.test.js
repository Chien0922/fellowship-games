import test from 'node:test'
import assert from 'node:assert/strict'
import { checkpoints } from '../src/checkpoints.js'
import { encodeRoom } from '../src/room.js'
import { create } from '../src/engine.js'

class Storage {
  getItem(k) {
    return this[k] ?? null
  }
  setItem(k, v) {
    this[k] = String(v)
  }
  removeItem(k) {
    delete this[k]
  }
}
function setup() {
  let now = 1700000000000
  const storage = { localStorage: new Storage(), sessionStorage: new Storage() }
  const saves = checkpoints(storage, () => now)
  const code = 'ABC234'
  const game = create(
    [
      { name: 'A', gender: 'm', online: true },
      { name: 'B', gender: 'f', online: true },
    ],
    [],
    () => 0,
  )
  const raw = encodeRoom({
    game,
    players: game.players,
    code,
    token: 'test',
    extra: [],
    revision: 5,
    elapsed: 0,
    seats: new Map(game.players.map((p, i) => [p, 'test-' + i])),
  })
  return {
    storage,
    saves,
    code,
    game,
    raw,
    advance: (ms) => {
      now += ms
    },
  }
}
test('預設只存原分頁，另開分頁拿不到名單或回座資料', () => {
  const { saves, storage, raw, code, game } = setup()
  saves.write(saves.tab, raw)
  saves.tick(saves.tab, code, 5, game.seq, 7000)
  assert.deepEqual(Object.keys(storage.localStorage), [])
  assert.equal(saves.read(saves.current().key).game.paused, 7000)
  storage.sessionStorage = new Storage()
  assert.equal(saves.current(), null)
  assert.deepEqual(saves.list(), [])
})
test('重開瀏覽器仍可還原，暫存到期不因存檔或回座延長，不影響其他房間', () => {
  const { saves, storage, raw, code, game, advance } = setup()
  const k = saves.enable(code)
  saves.write(k, raw)
  storage.sessionStorage = new Storage()
  assert.equal(saves.current(), null)
  assert.equal(saves.read(saves.list()[0].key).players.length, 2)
  advance(4 * 3600000 - 1)
  saves.write(k, raw)
  saves.tick(k, code, 5, game.seq, 8000)
  assert.equal(saves.read(k).game.paused, 8000)
  const other = saves.enable('DEF567')
  storage.localStorage.setItem(other, 'other')
  storage.localStorage.setItem('other-site', 'unrelated')
  advance(1)
  assert.deepEqual(
    saves.list().map((r) => r.code),
    ['DEF567'],
  )
  assert.equal(saves.read(k), null)
  assert.throws(() => saves.write(k, raw), /expired/)
  assert.equal(saves.current(), null)
  assert.deepEqual(Object.keys(storage.localStorage), [other, 'other-site'])
})
test('還原只縮短同房、同回合、同版本的倒數，不讓舊時間污染新一題', () => {
  const { saves, raw, code, game } = setup()
  saves.write(saves.tab, raw)
  for (const input of [
    ['ABC222', 5, game.seq, 3],
    [code, 5, game.seq - 1, 3],
    [code, 4, game.seq, 3],
    [code, 5, game.seq, 999999],
    [code, 5, game.seq, -10],
  ]) {
    saves.tick(saves.tab, ...input)
    assert.equal(saves.read(saves.tab).game.paused, game.duration)
  }
})
test('關閉備份或結束房間一併清除分頁指標與時鐘', () => {
  const { saves, code, game, raw, storage } = setup()
  const k = saves.enable(code)
  saves.write(k, raw)
  saves.tick(k, code, 5, game.seq, 9500)
  saves.remove(k)
  assert.equal(saves.current(), null)
  assert.equal(saves.read(k), null)
  assert.deepEqual(Object.keys(storage.localStorage), [])
  assert.deepEqual(Object.keys(storage.sessionStorage), [])
})
