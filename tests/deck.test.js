import test from 'node:test'
import assert from 'node:assert/strict'
import { mixed, paintings, refs, roundDeck, scriptureLinks, sides } from '../src/deck.js'
import { hans } from '../src/hans.js'

test('Jonah boarded at Joppa to flee to Tarshish', () => {
  const q = hans.find((q) => q.id === 48)
  assert.deepEqual(q.options[0], ['尼尼微', 'Nineveh'])
  assert.match(q.why[0], /尼尼微.*約帕.*船.*他施/)
  assert.match(q.why[1], /Nineveh.*Joppa.*Tarshish/)
})

test('the fast is forty days and nights, without dating the temptations', () => {
  const q = hans.find((q) => q.id === 51)
  assert.match(q.why[0], /四十晝夜/)
  assert.match(q.why[1], /forty days and (?:forty )?nights/i)
  assert.doesNotMatch(q.why.join(' '), /試探|tempt/i)
})

test('the art choices do not answer the later silver coins question', () => {
  const choices = paintings().flatMap((q) => q.options)
  assert.equal(choices.length, 16)
  assert.doesNotMatch(choices.flat().join(' '), /猶大|Judas/i)
})

test('phone links cover contiguous, disjoint and cross-chapter passages', () => {
  const links = (id) => {
    const q = hans.find((q) => q.id === id)
    return scriptureLinks(q.ref, q.citation)
  }
  assert.deepEqual(links(48), [{ ref: 'JON.1.1-3', label: '1:1–3' }])
  assert.deepEqual(links(6), [
    { ref: '1SA.17.17-23', label: '17:17–23' },
    { ref: '1SA.17.48-50', label: '17:48–50' },
  ])
  assert.deepEqual(links(16).map((l) => l.ref), ['GEN.1.31', 'GEN.2.1-2'])
  assert.deepEqual(links(22).map((l) => l.ref), ['EXO.19.20-25', 'EXO.20.1-17'])
  assert.deepEqual(links(26).map((l) => l.ref), ['EST.1.3', 'EST.2.17'])
  assert.deepEqual(links(21).map((l) => l.ref), ['EXO.16.14-15', 'EXO.16.31'])
  assert.deepEqual(links(33).map((l) => l.ref), ['JHN.11.1', 'JHN.11.43-44'])
  assert.deepEqual(links(49).map((l) => l.ref), ['NEH.2.17', 'NEH.6.15'])
  assert.deepEqual(links(15), [])
  assert.equal(hans.flatMap((q) => links(q.id)).length, 66)
  assert.deepEqual(links(1).map((l) => l.ref), ['JHN.6.9-13'])
  assert.deepEqual(scriptureLinks('JHN.6.13', refs['JHN.6.13']), [
    { ref: 'JHN.6.13', label: '6:13' },
  ])
  assert.deepEqual(scriptureLinks('invalid', '1:1'), [])
  assert.deepEqual(scriptureLinks(['JHN.6.13'], '1:1'), [])
  assert.deepEqual(scriptureLinks('JHN.6.13', 'John 6:1"'), [
    { ref: 'JHN.6.13', label: '6:13' },
  ])
})

test('the shepherds are named in the art reference and Bethlehem must be asked earlier', (t) => {
  let seed = 11
  t.mock.method(Math, 'random', () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const art = paintings().find((q) => q.ref === 'LUK.2.16')
  assert.deepEqual(scriptureLinks(art.ref, refs[art.ref]), [{ ref: 'LUK.2.15-16', label: '2:15–16' }])
  for (let i = 0; i < 128; i++) {
    const { mix } = roundDeck([])
    assert(!mix.some((q) => [6, 28, 35, 52, 53].includes(q.id)))
  }
})

test('hints avoid pointing to the answers or passages of other questions', () => {
  const hint = (id) => hans.find((q) => q.id === id).hint.join(' ')
  assert.match(hint(1), /偶數.*even/i)
  const baskets = hans.find((q) => q.id === 1).options.map(([, en]) => Number(en))
  assert.deepEqual(baskets.filter((n) => n % 2 === 0), [12, 10])
  assert.doesNotMatch(hint(31), /撒馬利亞人|Samaritan/i)
  assert.doesNotMatch(hint(32), /迦拿|Cana/i)
})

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
  const groups = [[12, 35], [39, 59], [8, 17, 40], [13, 14, 15], [28, 53], [19, 41], [23, 43]]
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
