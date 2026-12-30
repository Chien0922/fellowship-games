import test from 'node:test'
import assert from 'node:assert/strict'
import { createNight, advance, openChoices, retryPaint, seal, reveal, screen, submit } from '../src/engine.js'
import { board, cubeClock, mobile } from '../src/views.js'

function reach(kind) {
  const g = createNight(Array.from({length: 8}, (_, i) => ({
    name: 'P' + i, online: true, gender: i % 2 ? 'f' : 'm',
  })), [], () => 0)
  while (g.r.kind !== kind) {
    openChoices(g)
    if (g.phase === 'play') assert(seal(g))
    // Nobody drew, so the relay is skipped the way a host would.
    if (g.phase === 'retry') {
      assert(retryPaint(g, true))
      continue
    }
    if (g.phase === 'sealed') assert(reveal(g))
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

const phone = (s, en = false) => mobile(s, en, {selection: [], number: ''})
function answer(g, id, value, type = 'submit') {
  assert(submit(g, id, {type, seq: g.seq, uid: type + g.seq, value}))
}
test('開場、密約與中途榜分清關卡、題號和下一關', () => {
  const intro = reach('intro')
  seal(intro)
  reveal(intro)
  assert.match(board(screen(intro)), /個人戰.*選秀.*團隊戰.*押分/s)
  assert.match(phone(screen(intro, 0), true), /keep your solo/i)
  assert.match(phone(screen(reach('pact'), 0)), /機率不變/)
  const g = reach('board')
  assert.equal(screen(g, 0).nextChapter, 'side')
  assert.match(phone(screen(g, 0)), /下一關.*選邊站/)
  assert.doesNotMatch(phone(screen(g, 0)), /1\/2/)
  assert(advance(g))
  openChoices(g)
  assert.match(board(screen(g)), /個人戰 2\/3.*選邊站.*1\/5/s)
  do { seal(g); reveal(g); advance(g) } while (g.r.kind !== 'board')
  assert.equal(screen(g, 0).nextChapter, 'first')
})
test('改選保密，未初選與可留區的說明分開', () => {
  const g = reach('first')
  assert.match(phone(screen(g, 0)), /不能改選.*0 分/)
  openChoices(g)
  answer(g, 0, 0)
  answer(g, 1, 0)
  assert(seal(g) && reveal(g) && advance(g))
  assert.match(phone(screen(g, 0)), /改選保密.*初選 2 人/s)
  assert.match(phone(screen(g, 2)), /未初選.*0 分/)
  answer(g, 1, 4)
  assert.deepEqual(screen(g, 0).initial, [2, 0, 0, 0, 0])
  assert(!screen(g, 0).counts)
  assert(seal(g) && reveal(g))
  assert.deepEqual(screen(g, 0).counts, [1, 0, 0, 0, 1])
})
test('蛇形連選只在確定有下一手時預告', () => {
  const g = reach('draft')
  openChoices(g)
  const flags = []
  while (g.r.kind === 'draft') {
    const s = g.players.map(p => screen(g, p.id)).find(x => x.can)
    flags.push(phone(s).includes('連選兩人'))
    assert(seal(g) && reveal(g) && advance(g))
  }
  assert.deepEqual(flags, [false, true, false, true, false, false])
})
test('名畫收題撤下分數，揭曉才顯示隊別、答案與實得', () => {
  const g = reach('art')
  openChoices(g)
  const id = g.teams[0].ids.find(i => screen(g, i).can)
  answer(g, id, g.r.key)
  assert(seal(g))
  assert.doesNotMatch(board(screen(g)), /id="pts"|越早送出|原始分/)
  assert(reveal(g))
  assert.match(board(screen(g)), /A 隊.*選 [ABCD].*原始 100.*隊分 \+25/s)
})
test('卡片只向本隊顯示持有、使用、末題到期', () => {
  const g = reach('art')
  openChoices(g)
  const [a, b] = g.teams
  a.cards = ['clue']
  b.cards = ['half']
  const id = a.ids.find(i => screen(g, i).can)
  assert.match(phone(screen(g, id)), /按下即消耗 · 提示 ×1/)
  assert.match(phone(screen(g, a.ids.find(i => i !== id))), /持有 · 提示 ×1/)
  answer(g, id, 'clue', 'use')
  for (const i of a.ids) assert.match(phone(screen(g, i)), /本題已使用.*提示/)
  assert.doesNotMatch(board(screen(g)), /本題已使用/)
  assert.doesNotMatch(phone(screen(g, b.ids[0])), /本題已使用/)
  for (let i = 0; i < 4; ++i) {
    assert(seal(g) && reveal(g))
    const html = phone(screen(g, b.ids[0]))
    assert.match(html, i < 3 ? /持有.*二選一 ×1/ : /未使用.*已到期/)
    if (i < 3) assert(advance(g))
  }
})

test('方塊只傳遮圖提示給手機，倒數結束切換為憑記憶作答', () => {
  const g = reach('cube')
  openChoices(g)
  for (let i = 1; i < 4; i++) {
    assert.doesNotMatch(phone(screen(g, 0)), /cube-clock/)
    assert(seal(g) && reveal(g) && advance(g))
  }
  const s = screen(g, 0)
  assert.equal(s.heights, undefined)
  assert.equal(s.hide, true)
  assert.match(phone(s), /15 秒遮圖/)
  assert.match(cubeClock(12000), /3 秒遮圖/)
  assert.match(cubeClock(14999, true), /1s/)
  assert.match(cubeClock(15000), /憑記憶作答/)
  assert.match(cubeClock(29999, true), /from memory/)
})

test('再試一次的使用提示不擋第二次作答，答對只結算一次', () => {
  const g = reach('art')
  openChoices(g)
  const team = g.teams[0]
  team.cards = ['retry']
  const id = team.ids.find(i => screen(g, i).can)
  answer(g, id, 'retry', 'use')
  answer(g, id, (g.r.key + 1) % 4)
  const retry = screen(g, id)
  assert(!retry.done)
  assert.match(phone(retry), /本題已使用.*第一次未答對.*id="submit"/s)
  assert(submit(g, id, {type: 'submit', seq: g.seq, uid: 'retry-answer', value: g.r.key}))
  assert(screen(g, id).done)
  assert(seal(g) && reveal(g))
  assert.equal(screen(g, id).awarded, 25)
  assert.equal(team.cards.length, 0)
})

test('看片時不催促簽約，密約講解限定守護範圍，開放再提醒', () => {
  const g = reach('intro')
  assert.match(phone(screen(g, 0)), /先看大螢幕.*不用作答/)
  seal(g)
  reveal(g)
  assert.match(board(screen(g)), /三張.*不用選/)
  assert.doesNotMatch(board(screen(g)), /拿起手機/)
  advance(g)
  assert.match(phone(screen(g, 0)), /守護只免除押分損失/)
  openChoices(g)
  assert.match(board(screen(g)), /現在.*手機/)
})

test('方塊顯示自己填的零及正解，未答的人不捏造數字', () => {
  const g = reach('cube')
  openChoices(g)
  g.answers.set(0, 0)
  seal(g)
  reveal(g)
  assert.match(phone(screen(g, 0)), /你填的.*>0</)
  assert.match(phone(screen(g, 1), true), /No answer/)
})

test('押分分開顯示最好和最壞的變化，不押分時簡化結算', () => {
  const g = reach('stake')
  openChoices(g)
  const s = screen(g, 0)
  s.mine.score = 144
  s.mine.pact = {kind:'boost'}
  s.stakes = [0,30]
  assert.match(phone(s), /最多贏 44.*最多輸 22/)
  s.mine.pact.kind = 'shield'
  assert.match(phone(s,true), /Win up to 22.*lose up to 0/)
  const results = screen(reach('reveal'))
  assert.doesNotMatch(board(results), /\+0</)
  assert.match(board(results), /沒有人押分/)
})

test('全員不押分仍結算陷阱，榜單只列實際加減分', () => {
  const g = reach('stake')
  openChoices(g)
  g.players[0].pact = 1
  g.players[1].base = 200
  assert(seal(g) && reveal(g) && advance(g))
  assert(seal(g) && reveal(g) && advance(g))
  const result = screen(g)
  assert.equal(result.noWagers, true)
  assert.equal(result.traps.hit, 1)
  const html = board(result)
  assert.match(html, /沒有人押分.*1 個陷阱成功/)
  assert.match(html, /\+20</)
  assert.match(html, /-20</)
  assert.doesNotMatch(html, /\+0<|分數不變/)
})
