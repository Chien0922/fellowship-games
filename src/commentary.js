import { orderVoice } from './order.js'
import { examples } from './examples.js'
import { chapterFor, chapters, puzzles, stills } from './party.js'
import { refs, sides } from './deck.js'
import { hans } from './hans.js'

const prompts = {
  intro: '每一關都有一百分。個人分加上隊伍分，總分最高的人獲勝！',
  cube: '仔細看，這座建築一共有幾顆方塊？',
  first: '先在手機上選一區，按下送出。人數超過位子，全區都沒分。',
  port: '看看各區有幾人。你可以換一次，也可以不按，留在原區。',
  art: '從模糊的畫面，猜出這是哪個聖經故事。',
  paint: '第一棒，請在手機上畫出你的秘密名詞。',
  redraw: '下一棒，先看六秒，接著憑記憶畫出來。',
  guess: '最後一棒，看圖和字數，打出你猜的名詞。',
  teams: '找到自己的隊伍，請和隊友坐在一起。',
  board: '來看看目前的排名。',
  portEnd: '超過名額的區域零分，其他人拿到自己區域的分數。',
  relayEnd: '大家都猜對了嗎？一起看看每一棒的作品！',
  fallback: '請看大螢幕上的題目。',
  fallbackEnd: '正確答案和解說公布在大螢幕上。',
  cubeEnd: '一起從底層往上數。',
}
const tutorial = (kind, version) => chapterFor(kind, version).slice(1).map(x => x[0]).join('。').replace(/[。！]。/g, '。')
const tidy = s => s.replace(/(\d+):(\d+)/g, '$1 章 $2 節').replace(/–/g, '到').replace(/＿+/g, '什麼')
const explain = r => {
  const citation = (r.citation ?? refs[r.ref] ?? '').split(' · ')[0]
  return tidy('答案是，' + r.options[r.key][0] + '。' + r.why[0] + (citation ? '出自' + citation + '。' : ''))
}
export function reading(r) {
  if (r.kind === 'paint' && r.leg) return prompts.redraw
  return prompts[r.kind] ?? (r.q ? tidy(r.q[0]) : '')
}
export function announcement(r, phase, version) {
  if (r.kind === 'order') {
    if (!r.voiced) return ''
    if (phase === 'explain') return orderVoice.explain
    if (phase === 'result' || phase === 'play') return orderVoice[r.puzzle.theme]?.[+(phase === 'result')]
    return ''
  }
  if (phase === 'explain') return tutorial(r.kind, version)
  if (phase === 'read') return reading(r)
  if (phase === 'result') {
    if (r.why) return explain(r)
    if (r.kind === 'guess') return prompts.relayEnd
    if (r.kind === 'cube') return prompts.cubeEnd
    return prompts[r.kind + 'End'] ?? prompts[r.kind] ?? ''
  }
  return ''
}
export const cubeTotal = n => '一共是' + n + '顆。'
export const greetings = { intro: '歡迎來到，天選之夜。', podium: '現在，揭曉今晚的名次。' }
export function script() {
  const lines = new Set([...Object.values(prompts), ...examples.bible.map(x => x[0]), ...chapters.map(([keys]) => tutorial(keys[0]))])
  const jacob = { q:['創世記 25:26 提到雅各抓住哪裡？'], ref:'GEN.25.26', options:[['腳跟']], why:['雅各出生時抓住以掃的腳跟。'] }
  for (const r of [...sides(), jacob, ...hans, ...puzzles(), ...stills()]) {
    lines.add(tidy(r.q[0]))
    lines.add(explain({ key: 0, ...r }))
    for (const clue of r.clues ?? []) lines.add(clue[0])
  }
  for (let n = 1; n <= 65; n++) lines.add(cubeTotal(n))
  // Append new takes to keep the bank offsets of the existing recordings.
  for (const text of [...Object.values(greetings), tutorial('first', 7), tutorial('side', 7)]) lines.add(text)
  for (const [text] of Object.values(examples).flat()) lines.add(text)
  for (const text of Object.values(orderVoice).flat()) lines.add(text)
  return [...lines]
}
export const fallbackLine = result => result ? prompts.fallbackEnd : prompts.fallback
