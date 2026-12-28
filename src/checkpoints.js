import { decodeRoom } from './room.js'

const tab = 'chosen-night-host-v1'
const prefix = 'chosen-night-backup-v1:'
const backup = /^chosen-night-backup-v1:([A-Z2-9]{6}):(\d{13})$/
const lifetime = 4 * 60 * 60 * 1000

// A tab holds either the ordinary snapshot or a pointer to an explicitly enabled
// backup. Only the latter can be discovered from another tab. Never renew its TTL.
export function checkpoints(storage, now = Date.now) {
  const store = (key) => (key === tab ? storage.sessionStorage : storage.localStorage)
  function remove(key) {
    const target = store(key)
    target.removeItem(key)
    target.removeItem(key + ':clock')
    if (key !== tab && storage.sessionStorage.getItem(tab) === key) storage.sessionStorage.removeItem(tab)
  }
  function list() {
    const found = []
    const keys = Object.keys(storage.localStorage)
    for (const key of keys) {
      const match = backup.exec(key)
      if (!match) continue
      if (+match[2] <= now()) remove(key)
      else found.push({ key, code: match[1], expires: +match[2] })
    }
    return found.sort((a, b) => b.expires - a.expires)
  }
  function read(key) {
    const match = backup.exec(key)
    if (key !== tab && !match) throw Error('Invalid backup')
    if (match && +match[2] <= now()) {
      remove(key)
      return null
    }
    const target = store(key)
    const raw = target.getItem(key)
    if (!raw) return null
    const room = decodeRoom(raw)
    if (match && match[1] !== room.code) throw Error('Room mismatch')
    // Save only the countdown on idle ticks. A previous round or older revision
    // must never override an authoritative action, pause or pagehide snapshot.
    const clock = target.getItem(key + ':clock')
    if (clock && room.game?.phase === 'play') {
      const [code, revision, seq, left] = clock.split(':')
      if (
        code === room.code &&
        +revision === room.revision &&
        +seq === room.game.seq &&
        left &&
        +left >= 0 &&
        +left < room.game.paused
      ) {
        room.elapsed += room.game.paused - Number(left)
        room.game.paused = Number(left)
      }
    }
    return room
  }
  function current() {
    const raw = storage.sessionStorage.getItem(tab)
    if (!raw) return null
    const key = backup.test(raw) ? raw : tab
    const room = read(key)
    if (!room) {
      storage.sessionStorage.removeItem(tab)
      return null
    }
    return { key, code: room.code }
  }
  function write(key, raw) {
    if (key !== tab && !valid(key)) throw Error('Backup expired')
    store(key).setItem(key, raw)
    if (key !== tab) {
      storage.sessionStorage.setItem(tab, key)
      storage.sessionStorage.removeItem(tab + ':clock')
    }
  }
  function valid(key) {
    return key === tab || Number(backup.exec(key)?.[2]) > now()
  }
  function tick(key, code, revision, seq, left) {
    if (valid(key)) store(key).setItem(key + ':clock', [code, revision, seq, left].join(':'))
  }
  return {
    tab,
    list,
    current,
    read,
    write,
    tick,
    remove,
    valid,
    enable: (code) => prefix + code + ':' + (now() + lifetime),
  }
}
