import test from 'node:test'
import assert from 'node:assert/strict'
import { createNight, advance, openChoices, seal, reveal, screen, submit } from '../src/engine.js'
import { board, mobile } from '../src/views.js'

function reach(kind) {
  const g = createNight(Array.from({length: 8}, (_, i) => ({
    name: 'P' + i, online: true, gender: i % 2 ? 'f' : 'm',
  })), [], () => 0)
  while (g.r.kind !== kind) {
    openChoices(g)
    if (g.phase === 'play') assert(seal(g) && reveal(g))
    assert(advance(g, 2))
  }
  return g
}

test('名畫逐階預估符合實得，包含累計取整與作廢後重算', () => {
  const g = reach('art')
  assert.match(board(screen(g)), /整關滿分 100/)
  openChoices(g)
  for (const tier of [0, 1, null, 4]) {
    const t = g.teams[0]
    const id = t.ids.find(i => screen(g, i).can)
    const before = screen(g, id)
    if (tier !== null) {
      g.deadline -= tier * 2000
      assert(submit(g, id, {type: 'submit', seq: g.seq, uid: String(g.seq), value: g.r.key}))
      const after = screen(g, id)
      assert.match(mobile(after, false, {}), new RegExp('答對可得 ' + before.artGains[tier] + ' 分'))
      assert(seal(g) && reveal(g))
      assert.equal(screen(g, id).awarded, before.artGains[tier])
    } else assert(seal(g) && reveal(g, true))
    assert(advance(g))
  }
})

test('終榜密約重現本人的抽籤和實得，未押不抽，陷阱名字跳脫', () => {
  const g = reach('end')
  const state = screen(g, 0)
  const receipt = (kind, amount, mult, delta) => mobile({
    ...state, mine: {...state.mine, pact: {kind, name: '<X>'}},
    final: {...state.final, amount, mult, delta, sprung: true},
  }, false, {})
  assert.match(receipt('shield', 24, .75, 0), /−25%.*守護生效.*免扣 6 分.*押分實得 0 分/s)
  assert.match(receipt('boost', 19, 1.5, 20), /\+50%.*加碼生效.*額外 \+10 分.*押分實得 \+20 分/s)
  assert.doesNotMatch(receipt('shield', 0, 1, 0), /抽中|贏 0 分/)
  assert.match(receipt('trap', 0, 1, 0), /陷阱成功.*&lt;X&gt;/)
  assert.equal(screen(g).final, undefined)
})

test('選秀等待顯示所屬隊與隊員，旁觀者的討論代號是文字', () => {
  const g = reach('draft')
  assert.match(board(screen(g)), /連選/)
  openChoices(g)
  assert(seal(g) && reveal(g) && advance(g))
  const id = g.teams[0].ids[1]
  const html = mobile(screen(g, id), false, {})
  assert.match(html, /你在 A 隊/)
  for (const t of g.teams) for (const i of t.ids) assert(html.includes('P' + i))
  const b = reach('bible')
  openChoices(b)
  const viewer = b.players.map(p => screen(b, p.id)).find(s => !s.can)
  for (const c of 'ABCD') assert(mobile(viewer, true, {}).includes('<b>' + c + '</b>'))
})
