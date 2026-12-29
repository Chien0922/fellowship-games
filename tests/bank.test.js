import test from 'node:test'
import assert from 'node:assert/strict'
import { mixed, roundDeck, sides } from '../src/deck.js'

test('the age comparison names the verse in both languages before voting', () => {
  const item = sides().find((q) => q.ref === 'EXO.7.7')
  assert.match(item.q[0], /出埃及記 7:7/)
  assert.match(item.q[1], /Exodus 7:7/)
  assert.deepEqual(item.options[item.key], ['亞倫', 'Aaron'])
})

test('the Jericho question asks which Testament contains the book of Joshua', () => {
  const item = sides().find((q) => q.ref === 'JOS.6.20')
  assert.match(item.q[0], /約書亞記/)
  assert.match(item.q[1], /book of Joshua/i)
  assert.deepEqual(item.options[item.key], ['舊約', 'Old Testament'])
})

test('the mixed round distinguishes the feeding of the five thousand from the four thousand', () => {
  const item = mixed().find((q) => q.ref === 'JHN.6.13')
  assert.match(item.q[0], /五千人/)
  assert.match(item.q[1], /5,000|five thousand/i)
  assert.deepEqual(item.options[item.key], ['12', '12'])
})

test('related Bible questions stay apart across all three rounds', (t) => {
  let seed = 11
  t.mock.method(Math, 'random', () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const groups = [[12, 35], [39, 59], [8, 17, 40], [13, 14, 15], [28, 53], [19, 41]]
  const seen = new Set()
  for (let n = 1; n <= 512; n++) {
    const { side, bible, mix } = roundDeck([])
    const ids = [...side, ...bible, ...mix].map((q) => q.id).filter(Boolean)
    if (mix.some((q) => q.ref === 'GEN.8.11'))
      assert(!ids.includes(17), 'The ark hint gives away the dove')
    for (const group of groups) {
      const shared = ids.filter((id) => group.includes(id))
      assert(shared.length <= 1, `Deal ${n} includes ${shared}`)
    }
    for (const id of ids) seen.add(id)
  }
  assert.equal(seen.size, 60)
})
