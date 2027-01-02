import { orderStage, orderPhone } from './order-view.js'
import { orderRules } from './order.js'
import { exampleView } from './examples.js'
import { chapterFor, sceneValue } from './party.js'
import { scorePages } from './conductor.js'
import { cinema } from './cinema.js'
import { scenes } from './story.js'
import { cards as cardText, shortCards, scriptureLinks } from './deck.js'
import { teamName } from './draft.js'
import { face, lookOf, cheers } from './looks.js'
import { riskDelta, cubeMaskAt, roundScore } from './engine.js'
import { award } from './report.js'
import { images, drawingTools, peel, picture, cubes, pixel } from './graphics.js'
import { esc } from './html.js'
export { esc }
export const $ = (s) => document.querySelector(s)
// The projector shows the Chinese half. Phones pick a half through local().
const bi = ([zh]) => esc(zh)
// Citations are stored as “中文 · English”.
const refIn = (ref, lang) => String(ref ?? '').split(' · ')[+!!lang] ?? ref
export const emblem =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 0 28 16 16 32 4 16Z M16 3 6.3 16 16 29 25.7 16Z M16 6Q17 15 23 16Q17 17 16 26Q15 17 9 16Q15 15 16 6Z"/></svg>'
export const mark = '<span class="brand">' + emblem + '天選之夜</span>'
export const art = '<img class="art" src="./spotlight.svg" alt="">'
export const titleBlock = '<section><h1>天選之夜</h1><div class="wordmark" aria-hidden="true"></div></section>'
// The three cards seen in the film become the three acts of this game.
const acts = [
  ['M3 24Q24 -3 45 24Q24 51 3 24Z M31 24A7 7 0 1 1 17 24A7 7 0 1 1 31 24 M24 3V9 M24 39V45', '觀察', 'Notice', '三關自己賺分。', 'Use your eyes and your judgment to earn points.'],
  ['M6 25L17 10L29 17L40 10L46 23L28 40L21 40Z M6 25L17 22L26 29L46 23 M17 10V22 M26 29L28 40 M29 17L26 29', '信任', 'Trust', '保留個人分，隊分每人都加。', 'Share clues. Your team’s points count for you too.'],
  ['M24 3L29 18L44 24L29 30L24 45L19 30L4 24L19 18Z M8 8L13 13 M35 35L40 40 M8 40L13 35 M35 13L40 8', '抉擇', 'Decide', '各自押分，總分最高贏。', 'Choose your stake. Highest final score wins.'],
]
const playbill = '<div class="playbill"><h2>今晚，大家一起走過三幕</h2>' +
  '<p class="route">個人戰 → 選秀分隊 → 團隊戰 → 各自押分</p><div>' +
  acts.map(([path, label, en, action, hint], i) => '<section><small>0' + (i + 1) +
    '</small><svg viewBox="0 0 48 48" aria-hidden="true"><path d="' + path + '"/></svg><strong>' +
    label + '</strong><p>' + bi([action, hint]) + '</p></section>').join('') +
  '</div><p>' + bi(['三張故事卡不用選。先聽密約說明。', 'No need to choose a story card. Listen to the pact rules first.']) + '</p></div>'

export const story = [
  ['燈光亮起，先選一個秘密任務。', 'Lights up. Choose your secret mission.'],
  [
    '前半場的對手，可能成為你的隊友。',
    'Your rivals may soon be your teammates.',
  ],
  ['最後一次選擇，留給你自己。', 'The final call is yours alone.'],
]
export const titles = {
  order: orderRules[1],
  intro: ['序章', 'Prologue'],
  mission: ['秘密任務', 'Secret mission'],
  pact: ['密約', 'Secret pact'],
  cube: ['透視方塊', 'Cube count'],
  side: ['選邊站', 'Take a side'],
  watch: ['瞬間記憶', 'Flash memory'],
  memory: ['記憶作答', 'Recall'],
  first: ['席位爭奪', 'Limited seats'],
  port: ['改選或留下', 'Switch or stay'],
  board: ['目前戰況', 'Scoreboard'],
  rank: ['個人排名', 'Individual standings'],
  draft: ['隊長選秀', 'Team draft'],
  teams: ['隊伍就位', 'Meet your team'],
  bible: ['聖經線索猜謎', 'Bible riddles'],
  offer: ['能力三選一', 'Pick a card'],
  art: ['聖經經典場景', 'Bible scenes'],
  paint: ['你畫我猜', 'Drawing relay'],
  guess: ['猜畫', 'Guess'],
  mix: ['全能挑戰', 'Mixed challenge'],
  standings: ['暫定排名', 'Standings'],
  stake: ['最後抉擇', 'Final call'],
  reveal: ['風險揭曉', 'Returns'],
  end: ['今夜揭榜', 'Final results'],
}
// From v8 every Bible question has two choices, and the walkthrough calls the chapter by that name.
export const titleOf = (kind, version) => (kind === 'side' && version >= 8 ? ['聖經二選一', 'Take a side'] : titles[kind])
export const icons = [
  '書|Book',
  '日|Sun',
  '傘|Umbrella',
  '花|Flower',
  '星|Star',
  '月|Moon',
  '信|Letter',
  '琴|Piano',
  '心|Heart',
  '樹|Tree',
  '鐘|Bell',
  '魚|Fish',
].map((x) => x.split('|'))
const letters = 'ABCDEFGHIJKL'
const pool = (s) => {
  const n = s.players.length - s.teams.reduce((sum, t) => sum + t.ids.length, 0)
  return ['還有 ' + n + ' 人待選', n + (n === 1 ? ' player' : ' players') + ' left']
}
const pair = (n) => [String(n), String(n)]
const heading = (q) =>
  '<h2 class="' + (q[0].length > 25 ? 'long' : '') + '">' + bi(q) + '</h2>'
function chapter(s, en = false) {
  if (!(s.scoringVersion >= 5)) return ''
  const solo = { cube: 1, side: 2, first: 3, port: 3 }[s.kind]
  const team = { bible: 1, art: 2, paint: 3, guess: 3 }[s.kind]
  if (solo) return (en ? 'Solo ' : '個人戰 ') + solo + '/3'
  if (team) return (en ? 'Team ' : '團隊戰 ') + team + '/3'
  return ''
}
const rankKinds = ['rank', 'standings', 'reveal', 'end']
// Team cards. The first name in each card is the captain.
const availability = (t, en = false) => t.online == null ? '' :
  '<small>' + (en ? 'Online ' : '在線 ') + t.online + '/' + t.ids.length +
  (en ? ' · Relay ' : ' · 可接棒 ') + Math.min(4, t.online) +
  (en ? ' · Offline ' : ' · 待回座 ') + (t.ids.length - t.online) + '</small>'
const table = (s, picking) =>
  '<div class="roster" style="--cols:' + (s.teams.length > 5 ? Math.ceil(s.teams.length / 2) : s.teams.length) +
  '" data-rows="' + (s.teams.length > 5 ? 2 : 1) + '">' +
  s.teams.map((t) => '<div' + (picking === t.id ? ' class="now"' : '') + '><b>' + teamName(t.id) + '</b>' +
    t.ids.map((id) => s.players.find((p) => p.id === id)).map((p) => '<bdi class="named" data-seat="' + p.id + '"' + face(lookOf(p)) + '>' + (s.scoringVersion >= 12 && !p.online ? '待回座 · ' : '') + esc(p.name) + '</bdi>').join('') +
    availability(t) + '</div>').join('') +
  '</div>'
const card = '<i class="card">' + emblem + '</i>'
const deck = '<div class="deck" aria-hidden="true">' + card.repeat(3) + '</div>'
const grid = (items, highlight = []) =>
  '<div class="grid">' +
  items
    .map(
      (i, j) =>
        '<div class="' +
        (highlight.includes(j) ? 'match' : '') +
        '"><small>' +
        (j + 1) +
        '　</small>' +
        (i === null ? '?' : bi(icons[i])) +
        '</div>',
    )
    .join('') +
  '</div>'
export const ports = [25, 18, 12, 7, 3]
const prompt = (s) => {
  if (s.q) return s.q
  switch (s.kind) {
    case 'pact':
      return s.phase === 'result'
        ? ['密約都簽好了，最後才揭曉。', 'All signed. The outcome comes at the end.']
        : ['現在拿起手機，簽一份密約。', 'Now choose a pact on your phone.']
    case 'mission':
      return ['在手機上選一個秘密任務，達成加 60 分。', 'Choose a secret mission for a 60-point bonus.']
    case 'cube':
      if (s.scoringVersion >= 6) return ['總共有幾顆方塊？記得算背面和底層。','How many cubes? Count the back and base too.']
      return ['共有幾顆方塊？藏起來的也算。', 'How many cubes, including hidden ones?']
    case 'watch':
      return s.mode === 3
        ? ['記住最上排從左到右的順序', 'Remember the top row from left to right']
        : ['記住九格的內容和位置', 'Remember the items and positions']
    case 'memory':
      return s.mode === 1
        ? ['哪一項消失了？', 'Which item disappeared?']
        : s.mode === 3
          ? ['從左到右選出原本最上排的三項。', 'Select the original top row from left to right.']
          : [
              icons[s.target][0] + '原本在第幾格？',
              'Which square originally held the ' + icons[s.target][1].toLowerCase() + '?',
            ]
    case 'first':
      if (s.scoringVersion >= 10) return ['同區先選分數高，超額全區零分。', 'Earlier picks score more in each zone. Over capacity scores zero.']
      if (s.double)
        return ['最後一輪加倍。沒初選不能改選，本輪 0 分。', 'Double points. No pick means no switch and zero points.']
      return ['選一區坐下。最後人比位子多，這區就沒分。', 'Choose a zone. If it ends up too full, nobody there scores.']
    case 'port':
      if (s.scoringVersion >= 10) return s.counts
        ? ['同區按選定順序給分，超額全區零分。', 'Scores follow pick order in each zone. Over capacity scores zero.']
        : ['留下不用按，換區就排在新區的最後。', 'Do nothing to stay. Switch to join the back of a new queue.']
      if (s.counts)
        return s.counts.some((n, i) => n > s.limits[i])
          ? ['超額區 0 分，其餘區照常得分。', 'Red zones went over and score zero.']
          : ['沒有超額，各區照分數得分。', 'No zone went over. Each zone pays as shown.']
      if (s.pays)
        return [
          '這是剛才的人數。可以換一次，留下不用按。',
          'Initial counts only. Switch once in secret or do nothing to stay.',
        ]
      return [
        '改選一次，或留下。沒改就維持原選。',
        'Switch once or keep your first pick. No action means stay.',
      ]
    case 'draft':
      if (s.consecutive) return [teamName(s.team) + ' 隊連選兩人，先選第一位', 'Team ' + teamName(s.team) + ' picks twice. Pick one now.']
      return [teamName(s.team) + ' 隊選一位隊員', 'Team ' + teamName(s.team) + ', draft one player']
    case 'teams':
      return ['首位是隊長。個人分保留，隊分同額加給每人。', 'Captains are listed first. Keep solo points and add the same team score.']
    case 'offer':
      if (s.phase === 'result')
        return ['選卡完成，請在手機確認手牌。', 'Cards dealt. Check your hand on your phone.']
      return s.scoringVersion >= 5
        ? ['四種能力一覽，隊長從手機上的三張選一張。', 'Captains, pick one card for Art in Focus.']
        : ['答對的隊伍，由隊長選一張能力卡。', 'Captains of qualifying teams, pick one card.']
    case 'paint':
      return [
        '第 ' + (s.leg + 1) + ' 棒，只能畫圖，禁文字與數字。',
        'Artist ' + (s.leg + 1) + ', draw without letters or numbers.',
      ]
    case 'guess':
      return ['看圖猜題目', 'Guess the original prompt']
    case 'stake':
      return ['請在手機選擇押分比例', 'How much will you risk?']
    default:
      return titles[s.kind]
  }
}
function answerText(s) {
  if (s.word) return s.word
  if (s.kind === 'memory' && s.mode === 3) return [0, 1].map((i) => s.key.map((k) => icons[k][i]).join(' → '))
  if (s.kind === 'memory' && s.mode === 1) return icons[s.key]
  if (s.kind === 'memory') return pair(s.key + 1)
  return s.options?.[s.key] ?? pair(s.key)
}
function resultInfo(s) {
  const a = answerText(s)
  return (
    '<div class="answer">' +
    (s.options ? '<b>' + letters[s.key] + '</b>　' : '') +
    bi(a) +
    '</div>' +
    (s.why ? '<p class="explain">' + bi(s.why) + '</p>' : '') +
    '<div id="source">' +
    esc(refIn(s.ref)) +
    (s.source ? bi(s.source) : '') +
    '</div>'
  )
}
const bins = (s, counts) =>
  '<div class="tiles">' +
  (s.pays ?? ports)
    .map(
      (pts, i) =>
        '<div' + (counts && counts[i] > s.limits[i] ? ' class="over"' : '') +
        ' style="--fill:' + (counts ? Math.min(1, counts[i] / (s.limits[i] ?? Math.max(1, s.total))) : 0) + '"><b>' +
        letters[i] +
        '　' +
        (s.scoringVersion >= 10 ? '最高 ' : '') + pts +
        ' 分</b><strong>' +
        (counts ? counts[i] + ' / ' : '') +
        (s.limits[i] ?? '∞') +
        '</strong>' +
        bi(counts && counts[i] > s.limits[i] ? (s.counts ? ['超額 · 0 分', 'Over · 0 pts'] : ['初選超額', 'Over limit']) : counts ? (s.counts ? ['最終 / 名額', 'Final / limit'] : ['初選 / 名額', 'Initial / limit']) : ['名額', 'Capacity']) +
        (s.zones ? '<p class="there">' + s.zones[i].map((p) => '<i class="named"' + face(p.look) + ' title="' + esc(p.name) + '"></i>').join('') + '</p>' : '') +
        '</div>',
    )
    .join('') +
  '</div>'
const legacyStake = [
  '本局沿用原規則。投入額可能增減 50% 或 100%，機會均等。',
  'Original rules for this game. Gain or lose 50% or 100% of the stake with equal odds.',
]
function votes(s) {
  const most = Math.max(1, ...s.distribution)
  const total = s.distribution.reduce((sum, n) => sum + n, 0)
  return (
    '<div class="votes">' +
    s.distribution
      .map(
        (n, i) =>
          '<div' + (i === s.key ? ' class="key"' : '') + ' style="--fill:' + n / most + '"><b>' + letters[i] +
          '</b><span>' + esc(s.options[i][0]) + '</span><strong>' + (i === s.key ? '<em>✓</em> ' : '') + n + (total && s.kind === 'side' ? '<small> · ' + Math.round(100 * n / total) + '%</small>' : '') + '</strong></div>',
      )
      .join('') +
    '</div>'
  )
}
const odds = (steps = [-50, -25, 25, 50]) =>
  '<div class="odds">' +
  steps
    .map((n) => '<div class="' + (n > 0 ? 'up' : 'down') + '">' + (n > 0 ? '▲ +' : '▼ −') + Math.abs(n) + '%</div>')
    .join('') +
  '</div>'
const abilities = [
  ['half', '刪除兩個錯誤選項。', 'Two wrong options disappear.'],
  ['retry', '答錯可重試一次，不加時。', 'Play it first. A miss lets you pick again before time runs out.'],
  ['clue', '手機顯示一句提示。', 'One extra clue appears on your phone.'],
  ['focus', '先看更清晰的圖。限前 14 秒。', 'Your phone shows a sharper picture. First 14 seconds only.'],
]
const cardSymbols = { half: '×', retry: '↻', clue: '?', focus: '◎' }
const guide =
  '<div class="guide">' +
  abilities
    .map(([key, zh, en]) => '<div><strong><i aria-hidden="true">' + cardSymbols[key] + '</i>' + bi(shortCards[key].slice(0, 2)) + '</strong><p>' + bi([zh, en]) + '</p></div>')
    .join('') +
  '</div>'
// What the host reads out before the choices open. Phones stay short because this page carries the detail.
const rounds = (s) => s.round.split('/')[1]
// Who draws, who redraws and who guesses, with the current leg lit.
const lineup = (s) =>
  '<div class="lineup" data-many="' + (s.lineup.length > 5 || s.scoringVersion >= 12 && s.explain && s.lineup.length === 5) + '">' +
  s.lineup
    .map((t) => '<div data-who="' + t.id + '" class="' + (t.done ? 'done' : '') + '"><b>' + teamName(t.id) + ' 隊</b>' +
      t.line.map((p, i) => '<span class="' + (s.brief ? '' : i < t.leg ? 'past' : i === t.leg ? 'now' : '') + '"><small>' + (i === t.line.length - 1 ? '猜' : i + 1) + '</small><bdi class="named"' + face(p.look) + '>' + esc(p.name) + '</bdi></span>').join('') +
      (t.bench?.length ? '<span><small>未輪到</small>' + people(t.bench) + '</span>' : '') +
      (s.brief ? '' : t.stored ? '<strong>已封存</strong>' : t.offline ? '<strong>待回座</strong>' : '<strong class="state"></strong>') + '</div>')
    .join('') +
  '</div>'
// [icon, name, phone note, projector detail]
const pacts = {
  shield: ['🛡️', ['守護', 'Shield'], ['押分輸了不扣分', 'Lose nothing on a bad wager'], ['最後押分輸了，不扣分。', 'If your final wager loses, you lose nothing.']],
  boost: ['🔥', ['加碼', 'Boost'], ['機率不變，贏的分數翻倍', 'Same odds, double the gain'], ['機率不變，贏分翻倍。', 'Winning odds stay the same. Only the gain doubles.']],
  trap: ['🎯', ['陷阱', 'Trap'], ['猜中領先的人，搶 20 分', 'Name a leader and take 20'], ['指定一個人。押分前他領先，就從他身上搶 20 分。', 'Name one player. If they are leading before the wagers, take 20 of their points.']],
}
const pactCards = (counts) =>
  '<div class="guide pacts">' +
  Object.values(pacts)
    .map(([icon, name, , detail], i) => '<div><i>' + icon + '</i><strong>' + bi(name) + '</strong>' + (counts ? '<b>' + counts[i] + ' 人</b>' : '<p>' + bi(detail) + '</p>') + '</div>')
    .join('') +
  '</div>'
const demo = {
  phone:
    '<div class="demo"><p>' + bi(['誰離開了埃及？', 'Who left Egypt? · Ex 12:51']) + '</p><div><b>A</b>羅馬人</div><div class="pick"><b>B</b>以色列人</div>' +
    '<strong>' + bi(['確認送出 B', 'Submit B']) + '</strong><em>✓ ' + bi(['已收到', 'Received']) + '</em></div>',
  cube: '<div class="demo-cube"><canvas width="680" height="680"></canvas><p>' + bi(['例：這堆有 5 顆。', 'Sample: 5 cubes.']) + '</p></div>',
  clues:
    '<div class="three">' +
    [['有兩個輪子', 'Two wheels'], ['要用腳踩', 'You pedal it'], ['要戴安全帽', 'Wear a helmet']]
      .map((x, i) => '<div><strong>' + (i + 1) + '</strong><p>' + bi(x) + '</p></div>')
      .join('') +
    '<p>' + bi(['合起來就猜得到：腳踏車。', 'Together: a bicycle.']) + '</p></div>',
  blur: '<div class="blur">' + [100, 70, 30].map((n, i) => '<div><canvas data-demo="' + i + '"></canvas><b>原始 ' + n + '</b></div>').join('') + '</div>',
}
const briefs = {
  paint: (s) => ({
    title: ['你畫我猜，一棒傳一棒。', 'Draw it, pass it on, guess it.'],
    steps: [
      ['第 1 棒看題目，用手指畫出來，45 秒。不能寫字或數字。', 'Player 1 sees the prompt and draws it with a finger in 45 seconds. No letters or numbers.'],
      // A two-player relay goes straight from the drawing to the guess.
      ...((s.lineup?.[0]?.line.length ?? (s.role ? s.role.last + 1 : 4)) > 2
        ? [['中間的人看前一張畫 6 秒，再憑記憶重畫，35 秒。', 'Players in the middle see the last drawing for 6 seconds, then redraw it from memory in 35.']]
        : []),
      ['最後一棒看圖四選一，20 秒。共 ' + s.turns + ' 輪，每輪 ' + 100 / s.turns + ' 分。', 'The last player picks one of four answers in 20 seconds. ' + s.turns + (s.turns === 1 ? ' relay' : ' relays') + ', ' + 100 / s.turns + ' points each.'],
    ],
    visual: s.lineup ? lineup(s) : '',
  }),
  draft: (s) => {
    const teams = s.teams.map(t => teamName(t.id))
    const cycle = teams.concat(teams.slice().reverse())
    const count = s.players.length - teams.length
    const order = Array.from({ length: Math.min(count, 10) }, (_, i) => cycle[i % cycle.length]).join(' → ') + (count > 10 ? ' …' : '')
    return {
      title: ['隊長就位，從 A 隊開始選人', 'Captains pick first, starting with A'],
      steps: [
        ['個人賽交卷滿兩關者優先，低分先當隊長，同分抽籤。', 'Priority goes to players who answered in at least two solo stages. Lowest scores first, ties random.'],
        ['每手 8 秒，選亮起的名字再確認。男女名額要平衡，超時代選。', 'Pick an available name and confirm within 8 seconds, or the game picks for you.'],
        ['輪流選到最後一隊再往回選，換方向可連選。滿隊跳過。', 'Team sizes and gender counts stay balanced. Reverse direction each round and skip full teams.'],
      ],
      visual: table(s, s.team),
      example: ['選人順序　' + order, 'Pick order: ' + order],
    }
  },
  pact: (s) => ({
    title: ['密約信封裡，有三個選擇。', 'Inside the envelope are three secret pacts.'],
    steps: [['開放後在手機三選一。最後押分才生效，沒選就是守護。', 'Pick one when prompted. It takes effect at the final wager. Shield is the default.']],
    visual: '<div class="pact-letter"><svg aria-hidden="true" viewBox="0 0 120 80">' +
      '<rect x="3" y="3" width="114" height="74" rx="6" fill="#12243a" stroke="currentColor" stroke-width="3"/>' +
      '<path d="M5 73L46 37H74L115 73M4 6L60 48L116 6" fill="#243956" stroke="currentColor" stroke-width="3"/>' +
      '<circle cx="60" cy="45" r="15" fill="#873c3e" stroke="currentColor" stroke-width="2"/>' +
      '<path d="M60 33L63 42L72 45L63 48L60 57L57 48L48 45L57 42Z" fill="currentColor"/></svg>' + pactCards() + '</div>',
    extra: Object.values(pacts).map(([icon, name, , detail]) => [icon + ' ' + name[1], detail[1]]),
    example: ['「領先」是前四分之一，現在就是前 ' + s.top + ' 名，同分也算。每人最多被搶 20 分。', 'Leading means the top quarter, now the top ' + s.top + ' including ties. Nobody loses more than 20 to traps.'],
  }),
  side: (s) => ({
    title: ['示範題：怎麼送出答案？', 'Example: How to submit an answer'],
    steps: [
      ['手機選一項，按「確認送出」。', 'Choose one answer on your phone and submit.'],
      ['看到「已收到」就不能改了。', '“Received” means your answer is final.'],
      ['共 ' + rounds(s) + ' 題共 100 分。首題 30 秒，其餘 20 秒。', rounds(s) + ' questions, 100 points total. 30 seconds first, then 20.'],
    ],
    visual: demo.phone,
    beside: true,
  }),
  cube: (s) => ({
    title: ['數方塊，看不見的也要算。', 'Count every cube, hidden ones too.'],
    steps: [
      ['每一柱都從底部堆滿，沒有懸空。', 'Every column is filled from the bottom. Nothing floats.'],
      ['在手機輸入總數，按「確認送出」。', 'Enter the total on your phone and submit.'],
      s.masked
        ? ['最後一題只看 15 秒就會遮住，先數好再填。', 'The last one is covered after 15 seconds.']
        : ['共 ' + rounds(s) + ' 題，答對的人分數一樣。', rounds(s) + ' rounds. Everyone who is right scores the same.'],
    ],
    visual: demo.cube,
    beside: true,
  }),
  bible: () => ({
    title: ['全隊一起想，代表送出。', 'Think together. One player submits.'],
    steps: [
      ['第一題，有線索的隊員輪流念出來。', 'On the first question, read out any clues on your phone.'],
      ['每題換一位代表。輪到誰，手機會亮「輪到你了」。', 'The sender changes each time. Their phone says “Your turn”.'],
      ['最後一題答對的隊，可以自己挑能力卡。', 'Get the last one right and your captain picks a card.'],
    ],
    visual: demo.clues,
    beside: true,
  }),
  art: () => ({
    title: ['猜畫中的聖經故事，整關滿分 100。', 'Name the Bible story. Sooner scores more.'],
    steps: [
      ['每 2 秒更清楚，越早答對越高分。', 'The picture sharpens every 2 seconds as the value drops from 100 to 30.'],
      ['各畫原始分取平均，手機顯示可加幾分。', 'We average the paintings. Your phone shows the points you can earn.'],
      ['限時 20 秒。卡片一按就用掉，須在送出前使用。', '20 seconds. Tapping a card spends it immediately. Use before submitting.'],
    ],
    visual: demo.blur,
    beside: true,
  }),
  first: (s) => ({
    title: ['想拿高分，還是避開人群？', 'Go for points or avoid the crowd?'],
    steps: [
      ['15 秒內初選，沒選不能改選，這輪 0 分。共 ' + rounds(s) + ' 輪，最後一輪加倍。', 'Pick in 15 seconds or score zero with no switch. ' + rounds(s) + ' rounds. The last pays double.'],
      ['公布初選人數後談判 25 秒。可秘密換一次，留下不用按。', 'Initial counts stay fixed. Negotiate for 25 seconds. Switch once in secret or stay.'],
      ['名額內，人人得分。多一人，整區零分。', 'Within the limit, everyone there scores. Over it, everyone gets zero.'],
    ],
    example: [
      '例：A 區名額 ' + s.limits[0] + ' 人。來了 ' + (s.limits[0] + 1) + ' 人，這 ' + (s.limits[0] + 1) + ' 人都拿 0 分。',
      'Zone A holds ' + s.limits[0] + '. If ' + (s.limits[0] + 1) + ' show up, all of them score zero.',
    ],
    visual:
      '<div class="tiles">' +
      s.pays
        .map((n, i) => '<div><b>' + letters[i] + '　' + n + ' 分</b><strong>' + (s.limits[i] ? bi(['名額 ' + s.limits[i], 'Limit ' + s.limits[i]]) : bi(['不限', 'No limit'])) + '</strong></div>')
        .join('') +
      '</div>',
  }),
  offer: () => ({
    title: ['四種能力隨機抽三張，答對的隊選一張。', 'Three of four cards are drawn. Qualifying teams pick one.'],
    steps: [
      ['答對的隊，隊長從手機上的三張選一張，20 秒。沒選就拿第一張。', 'Captains who got it right pick one of three. 20 seconds. The first card is the default.'],
      ['沒答對的隊，已經隨機拿到一張。', 'Other teams already hold a random card.'],
      ['猜畫時由代表在送出答案前使用，全隊只能用一次。', 'Your representative plays it before submitting. One use per team.'],
    ],
    visual: guide,
    extra: abilities.map(([key, , en]) => [shortCards[key][1], en]),
  }),
  stake: () => ({
    title: ['最後一押，你要押多少？', 'How many points will you risk?'],
    steps: [
      ['手機選不押、10% 或 20%，後半名次也可押 30%。', 'Choose 0%, 10% or 20% on your phone. The lower half can also stake 30%.'],
      ['下方是系統抽籤結果，每種機率 25%。', 'Everyone draws one result. All four are equally likely.'],
      ['輸贏只算你押的部分，再結算密約。', 'The draw applies to your stake. Pacts are settled separately.'],
    ],
    example: [
      '例：你有 200 分，押 20% 就是 40 分。密約生效前會增減 10 或 20 分。',
      'With 200 points, a 20% stake is 40. Gain or lose 10 or 20 before pacts apply.',
    ],
    visual: odds(),
  }),
}
const briefing = (s) => {
  if (s.example) return exampleView(s)
  if (s.scoringVersion >= 6) {
    if (!s.explain) return '<div class="read-in"><small>準備作答</small>' +
      heading(s.readPrompt ?? prompt(s)) + '<p>提示音響起後開始</p></div>'
    const [, title, ...steps] = chapterFor(s.kind, s.scoringVersion)
    const visual = s.kind === 'draft' ? table(s, s.team) : s.lineup ? lineup(s)
      : s.scoringVersion >= 9 ? '' : s.kind === 'cube' ? demo.cube : s.kind === 'side' ? demo.phone : ''
    const beside = s.scoringVersion < 9 && ['cube','side'].includes(s.kind)
    return '<div class="brief' + (beside ? ' beside' : '') + '">' + heading(title) +
      '<ol>' + steps.map(pair => '<li><span>' + bi(pair) + '</span></li>').join('') + '</ol>' + visual + '</div>'
  }
  const b = briefs[s.kind](s)
  return (
    '<div class="brief' + (b.beside ? ' beside' : '') + '">' + heading(b.title) + '<ol>' + b.steps.map((x) => '<li><span>' + bi(x) + '</span></li>').join('') + '</ol>' +
    b.visual + (b.example ? '<p class="example">' + bi(b.example) + '</p>' : '') + '</div>'
  )
}
export function animateRanks(s, page) {
  const rows = document.querySelectorAll('#stage :is(.moves,.places) > div')
  if (!rows.length || !(s.scoringVersion >= 6)) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const old = [...s.players].sort((a,b) => (a.was?.[0] ?? 99) - (b.was?.[0] ?? 99))
  rows.forEach((node, i) => {
    const p = s.players[page * 10 + i]
    const delta = (p.was?.[0] ?? p.rank) - p.rank
    if (delta && !node.querySelector('i')) {
      const badge = document.createElement('i')
      badge.className = delta > 0 ? 'up' : 'down'
      badge.textContent = (delta > 0 ? '▲' : '▼') + Math.abs(delta)
      node.querySelector('strong').before(badge)
    }
    if (reduced || !$('#stage').classList.contains('enter')) return
    if (delta && node.closest('.places')) {
      const oldRow = rows[Math.max(0, Math.min(rows.length - 1, old.indexOf(p) - page * 10))]
      node.animate([{transform:'translate(' + (oldRow.offsetLeft-node.offsetLeft) + 'px,' +
        (oldRow.offsetTop-node.offsetTop) + 'px)', opacity:.65}, {transform:'none', opacity:1}],
        { duration:1350, easing:'cubic-bezier(.3,.05,.1,1)' })
    }
    if (delta > 0) node.classList.add('climbing')
    const number = node.querySelector('strong'), start = performance.now()
    const before = p.was?.[1] ?? 0
    function frame() {
      if (!number.isConnected) return
      const t = Math.max(0, Math.min(1, (performance.now() - start - i * 35) / 1450))
      number.textContent = t === 1 ? p.score : Math.round(p.score - (p.score - before) * (1 - t) ** 3)
      if (t < 1) requestAnimationFrame(frame)
    }
    frame()
  })
}
// Everyone starts where they stood last time, then slides to the new place.
function moves(s, page) {
  const gained = (p) => roundScore(p.score - (p.was?.[1] ?? 0))
  const climbed = (p) => (p.was ? p.was[0] - p.rank : 0)
  const best = (f) => {
    const top = Math.max(...s.players.map(f))
    return { top, who: s.players.filter((p) => f(p) === top) }
  }
  const call = ({ who }) => (who.length > 3 ? [who.length + ' 人', who.length + ' players'] : [0, 1].map((i) => who.map((p) => p.name).join(['、', ', '][i])))
  const climb = best(climbed), haul = best(gained)
  const title =
    climb.top > 0
      ? [0, 1].map((i) => [call(climb)[0] + ' 往上衝 ' + climb.top + ' 名！', call(climb)[1] + ' up ' + climb.top + '!'][i])
      : haul.top > 0
        ? [call(haul)[0] + ' 進帳最多，+' + haul.top, call(haul)[1] + ' scored the most, +' + haul.top]
        : ['名次沒有變動。', 'No change this time.']
  const old = [...s.players].sort((a, b) => (a.was?.[0] ?? 99) - (b.was?.[0] ?? 99))
  return (
    heading(title) +
    '<div class="moves" data-few="' + (s.players.length <= 7) + '">' +
    s.players
      .slice(page * 10, page * 10 + 10)
      .map((p, i) => {
        const from = p.was ? Math.max(-10, Math.min(10, old.indexOf(p) - (page * 10 + i))) : 0
        const up = climbed(p)
        return (
          '<div class="r' + p.rank + '" style="--from:' + from + '"><b>' + p.rank + '</b><span class="named"' + face(lookOf(p)) + '>' + esc(p.name) + '</span>' +
          (up ? '<i class="' + (up > 0 ? 'up' : 'down') + '">' + (up > 0 ? '▲' : '▼') + Math.abs(up) + '</i>' : '') +
          (gained(p) > 0 ? '<em>+' + gained(p) + '</em>' : '') + '<strong>' + p.score + '</strong></div>'
        )
      })
      .join('') +
    '</div>'
  )
}
// One card per team: who is answering, whether they locked in, then what they said.
const sides = (list, handingOff = false) =>
  '<div class="sides" data-many="' + (list.length > 6) + '">' +
  list
    .map((t) => {
      const known = t.right !== undefined
      return (
        '<div data-who="' + t.id + '" class="' + (known ? (t.right ? 'right' : 'wrong') : t.done ? 'done' : '') + '"><b>' + teamName(t.id) + ' 隊</b>' +
        (t.name ? '<span class="named"' + face(t.look) + '>' + esc(t.name) + '</span>' : '<span></span>') +
        (known
          ? '<strong>' + (Number.isInteger(t.value) ? '選 ' + letters[t.value] + ' ' + (t.right ? '✓' : '✕') : '未答') +
            (t.raw != null ? '<small><span>原始 ' + t.raw + ' → </span>隊分 ' : ' ') +
            (t.points > 0 ? '+' : '') + t.points + (t.raw != null ? '</small>' : '') + '</strong>'
          : handingOff ? '<strong>隊長選卡</strong>' : '<strong class="state"></strong>') +
        '</div>'
      )
    })
    .join('') +
  '</div>'
const confetti =
  '<div class="confetti" aria-hidden="true">' +
  Array.from({ length: 36 }, (_, i) => '<i style="left:' + ((i * 37) % 100) + '%;--d:' + ((i * 7) % 12) / 8 + 's;--x:' + (((i * 29) % 17) - 8) + 'cqw"></i>').join('') +
  '</div>'
const people = (list) => list.map((p) => '<bdi class="named"' + (p.id == null ? '' : ' data-seat="' + p.id + '"') + face(p.look) + '>' + esc(p.name) + '</bdi>').join('')
const solved = (s) =>
  '<div class="solved' + (s.solved.length ? '' : ' nobody') + '" data-size="' + (s.solved.length > 14 ? 's' : 'l') + '"><strong>' +
  bi(s.solved.length ? ['答對 ' + s.solved.length + ' 人', s.solved.length + ' correct'] : ['這題沒有人答對', 'Nobody got it']) + '</strong>' + people(s.solved) + '</div>'
const crew = (list) =>
  '<div class="crew" data-size="' + (list.length > 24 ? 's' : list.length > 12 ? 'm' : 'l') + '">' +
  list
    .map((c) =>
      c.team
        ? '<i data-who="' + c.id + '" class="' + (c.done ? 'done' : '') + '">' + teamName(c.id) + '</i>'
        : '<i data-who="' + c.id + '" class="named ' + (c.done ? 'done' : '') + (c.online ? '' : ' away') + '"' + face(c.look) + ' title="' + esc(c.name) + '"></i>',
    )
    .join('') +
  '</div>'
export const receiptLabel = (s) => s.kind === 'port'
  ? '已回覆 ' + s.received + ' 人，未回覆留在原區'
  : '已收　' + s.received + ' / ' + s.total

export function board(s, page = 0) {
  const k = s.kind,
    result = s.phase === 'result',
    q = prompt(s)
  if (s.scene && (k === 'scene' || !result)) return cinema(s)
  if (k === 'intro' && result && s.scoringVersion >= 6)
    return '<div class="opening-rules">' + heading(['三關個人戰，三關團隊戰', 'Three solo games, three team games']) + '<p>個人 300 分 ＋ 團隊 300 分</p><strong>' +
      (s.scoringVersion >= 10 ? '每題越早答對，得分越高' : '總分最高的人獲勝') + '</strong></div>'
  if (k === 'intro' && result && s.scoringVersion >= 5) return playbill
  if (k === 'intro' && result)
    return (
      '<div class="poster"><div>' +
      mark +
      titleBlock +
      '</div>' +
      art +
      '</div>'
    )
  if (k === 'intro')
    return (
      '<div class="poster story"><div>' +
      mark +
      '<div id="story">' +
      heading(story[0]) +
      '</div><div class="wordmark" aria-hidden="true"></div></div>' +
      art +
      '</div>'
    )
  let body = heading(q)
  if (s.reading) body = '<div class="passage"><p class="reading">' + esc(refIn(s.reading)) + '</p>' + body + '</div>'
  if (k === 'order') body = orderStage(s)
  else if (s.brief) body = briefing(s)
  else if (k === 'pact') body += pactCards(result ? s.signed : undefined)
  else if (s.void && s.scoringVersion >= 6) body = heading(['本題已取消，依有效題目重算。'])
  else if (s.void) body = heading(['本題已取消，能力已退還', 'Question voided. Cards refunded.'])
  else if (k === 'board') body = moves(s, page)
  else if (rankKinds.includes(k)) {
    const unchanged = k === 'reveal' && s.noWagers && !s.traps?.hit
    body =
      '<div class="places">' +
      s.players
        .slice(page * 10, page * 10 + 10)
        .map(
          (p) =>
            '<div class="r' + p.rank + '" style="--fill:' +
            Math.max(0, p.score) / Math.max(1, ...s.players.map((q) => q.score)) + '"><b>' +
            p.rank +
            '</b><span class="named"' + face(lookOf(p)) + '>' +
            esc(p.name) +
            '</span>' +
            (k === 'rank' && !p.online ? '<small class="offline">待回座</small>' : '') +
            '<strong>' +
            (k === 'reveal' && (!s.noWagers || p.bonus)
              ? p.base + (s.noWagers ? '' : ' <i class="' + (p.delta > 0 ? 'up' : p.delta < 0 ? 'down' : '') + '">' + (p.delta >= 0 ? '+' : '') + p.delta + '</i>') + (s.scoringVersion >= 5 ? (p.bonus ? ' <i class="' + (p.bonus > 0 ? 'up' : 'down') + '">' + (p.bonus > 0 ? '+' : '') + p.bonus + '</i>' : '') : ' +' + p.bonus) + ' = '
              : '') +
            p.score +
            '</strong></div>',
        )
        .join('') +
      '</div>'
    if (k === 'reveal') body = (unchanged
      ? '<p>沒有人押分' + (s.traps?.miss ? '，陷阱全數落空' : '') + '，分數不變。</p>'
      : s.scoringVersion >= 5
      ? (s.noWagers ? '<p>沒有人押分' : '<p>原分 ＋ 押分輸贏') + (s.traps ? (s.noWagers ? '，只計陷阱。這次 ' : ' ＋ 陷阱。這次 ') + s.traps.hit + ' 個陷阱成功，' + s.traps.miss + ' 個落空。' : '') + '</p>'
      : '<p>原分 ＋ 風險增減 ＋ 任務</p>') + body
    if (k === 'end')
      body =
        heading(['今晚的最終排名', 'Final standings']) +
        body +
        '<div class="finalteams"><span>' + bi(['隊伍', 'Teams']) + '</span>' +
        s.teams
          .slice()
          .sort((a, b) => b.score - a.score)
          .map((t, i, all) => '<div' + (t.score === all[0].score ? ' class="best"' : '') + '><b>' + teamName(t.id) + '</b>' + t.score + '</div>')
          .join('') +
        '</div>' + confetti
  } else if (k === 'draft' || k === 'teams')
    body +=
      table(s, k === 'draft' ? s.team : undefined) +
      (s.hostPick ? '<p>請主持人代選，待回座者需手動確認。</p>' :
        s.deputy ? '<p>隊長待回座，由 ' + esc(s.deputy) + ' 代選。</p>' : '') +
      (s.uneven ? '<p>' + (s.moved === null ? '保留原席與男女名額後，無法平衡各隊在線人數。' : '公布分隊後在線人數有變，保留原席。') + '</p>' :
        s.moved ? '<p>為平衡在線人數，已調整 ' + s.moved + ' 名隊員。請依上方名單入座。</p>' : '') +
      (k === 'draft' && !result
        ? '<div class="pool" data-size="' + (s.players.length > 20 ? 's' : 'l') + '"><strong>' + bi(pool(s)) + '</strong>' + people(s.players.filter(p => p.team < 0).map(p =>
          s.scoringVersion >= 12 && !p.online ? { ...p, name: '待回座 · ' + p.name } : p)) + '</div>'
        : '') +
      (k === 'teams' && s.minority < s.teams.length
        ? '<p>男女混合上限：' + s.minority + '</p>'
        : '')
  else if (k === 'cube' && result && s.worth) {
    body = '<section class="breakdown"><div><h2>一層一層數</h2><ol id="layers"></ol>' +
      '<strong id="total-cubes"></strong></div><canvas width="860" height="720"></canvas></section>'
  } else if (k === 'cube')
    body =
      '<section><div>' +
      (result
        ? resultInfo(s) +
          '<p>' +
          s.heights
            .map((_, i) => s.heights.filter((h) => h > i).length)
            .filter(Boolean)
            .join(' + ') +
          '</p>'
        : body + (s.hide && s.phase === 'play' ? '<p class="cube-clock"></p>' : '')) +
      '</div><canvas width="680" height="680"></canvas></section>'
  else if (k === 'watch' || k === 'memory')
    body =
      '<section><div>' +
      (result ? resultInfo(s) : body) +
      '</div>' +
      (s.grid
        ? grid(
            s.grid,
            result ? (s.mode === 3 ? [0, 1, 2] : [s.mode === 1 ? s.grid.indexOf(s.key) : s.key]) : [],
          )
        : '') +
      '</section>'
  else if (k === 'first' || k === 'port') body += bins(s, s.counts || s.initial)
  else if (k === 'art')
    body =
      '<section><div>' +
      (result
        ? resultInfo(s) + (s.author ? '<p class="small">' + esc(s.author) + '，大都會藝術博物館 ' + s.art + '</p>' : '')
        : s.phase === 'sealed'
          ? heading(['已收題，按各隊送達時間計分。', 'Closed. Scores use each team’s submission time.'])
          : body +
          '<p class="mosaic" id="pts"></p><p>' +
          bi(s.scoringVersion >= 3 ? ['越早送出，分數越高。', 'Answer sooner to score more.'] : ['手機鎖分再回答。', 'Lock first, then answer.']) +
          '</p>') +
      '</div><div id="art"></div></section>'
  else if ((k === 'paint' || k === 'guess') && s.lineup && s.phase !== 'retry') body += lineup(s)
  else if (k === 'guess' && result) {
    const chain = s.chains[page]
    body =
      heading([teamName(page) + ' 隊 · ' + chain.word[0], 'Team ' + teamName(page) + ' · ' + chain.word[1]]) +
      '<div class="row chain">' +
      chain.images.map((_, i) => '<figure><canvas width="500" height="500"></canvas>' + (chain.by?.[i]?.name ? '<figcaption>' + people([chain.by[i]]) + ' 畫的</figcaption>' : '') + '</figure>').join('') +
      '</div><p class="guessed ' + ((chain.correct ?? (chain.guess === chain.word)) ? 'right' : 'wrong') + '">' +
      (chain.skipped ? '本輪略過，0 分' : (chain.by?.[chain.images.length]?.name ? people([chain.by[chain.images.length]]) + ' 猜：' : '') + bi(chain.guess || ['沒有作答', 'No answer']) +
        ((chain.correct ?? (chain.guess === chain.word)) ? ' ✓' + (chain.points ? ' +' + chain.points : '') : ' ✕')) +
      '</p>'
  } else if (s.hints) {
    body = '<div class="shared"><div><h2>' + bi(s.q) + ' <small>提示 ' + s.hints.length + ' / 3</small></h2>' +
      s.hints.map((x,i) => '<p><b>0' + (i + 1) + '</b>' + bi(x) + '</p>').join('') +
      '</div><div class="list">' + s.options.map((x,i) => '<div><b>' + letters[i] + '</b><span>' + bi(x) + '</span></div>').join('') +
      '</div></div>'
  } else if (s.options) {
    body = result
      ? '<section class="verdict"><div>' + resultInfo(s) + '</div>' + votes(s) + '</section>'
      : body +
        '<div class="list' + (s.options.length === 3 && s.options.every(([a]) => a.length <= 7) ? ' trio' : '') + '">' +
        s.options.map((x, i) => '<div><b>' + letters[i] + '</b><span>' + bi(x) + '</span></div>').join('') +
        '</div>'
  } else if (k === 'offer') body = s.scoringVersion >= 5 && !result ? body + guide : '<section><div>' + body + '</div>' + deck + '</section>'
  else if (k === 'stake')
    body +=
      '<p>系統抽籤 · 以下四種結果各有 25% 機率</p>' +
      odds(s.scoringVersion === 1 ? [-100, -50, 50, 100] : undefined) +
      '<p>' +
      bi(
        s.scoringVersion === 1
          ? legacyStake
          : [
              '只計算押下的分數，不是全部積分。',
              'The draw applies only to your stake.',
            ],
      ) +
      '</p>'
  else if ((k === 'paint' || k === 'guess') && s.phase === 'retry' && s.scoringVersion >= 12)
    body = heading(k === 'guess'
      ? ['末棒缺人，等待主持人處理。', 'Missing guesser. Waiting for the host.']
      : ['第 ' + (s.leg + 1) + ' 棒缺畫，已交畫作保留。', 'Drawing missing on leg ' + (s.leg + 1) + '. Received drawings are safe.']) +
      '<p>' + s.missing.map(teamName).join('、') + ' 隊 · 等待回座或重開未交棒' +
      (s.canShorten ? '，也可沿用上一張畫' : '') + '</p>'
  else if (k === 'paint' && s.phase === 'retry')
    body =
      heading(s.scoringVersion >= 6 ? ['缺畫隊伍將自動略過，本輪零分。', 'Missing drawings will be skipped and score zero.'] :
        ['以下隊伍缺畫，可重開或略過。', 'Missing drawings. Retry or skip these teams.']) +
      '<p>' +
      s.missing.map(teamName).join(' · ') +
      '</p>'
  const label =
    result && s.unlock && s.scoringVersion >= 3 && !s.void
      ? s.qualified + ' 隊三選一，其餘隨機'
      : result && s.unlock && !s.void
        ? s.qualified
          ? s.qualified + ' 隊抽卡'
          : '無隊抽卡'
        : s.brief
          ? '說明中，還不用選'
        : s.paused
          ? '暫停'
          : s.phase === 'sealed'
            ? '已收題'
            : s.phase === 'end'
              ? '完場'
              : result
                ? '結算'
                : receiptLabel(s)
  const names = (ids) => ids.map(teamName).join('、')
  const double = [
    s.doubled?.length ? names(s.doubled) + ' 隊加倍！' : '',
    s.arming?.length ? names(s.arming) + ' 隊可宣告加倍' : '',
  ].filter(Boolean)
  return (
    (s.phase === 'play' && !s.brief && k !== 'order' && !briefs[k] && /^1\//.test(s.round || '') && !['port', 'memory', 'offer'].includes(k)
      ? '<div class="stinger" aria-hidden="true"><b>' + titleOf(k, s.scoringVersion)[0] + '</b></div>'
      : '') +
    '<div class="board"><header>' +
    mark +
    '<span>' +
    (chapter(s) ? chapter(s) + ' · ' : '') + titleOf(k, s.scoringVersion)[0] +
    (s.nextChapter ? (s.midway ? ' · 繼續 ' : ' · 下一關 ') + titleOf(s.nextChapter, s.scoringVersion)[0] : '') +
    (!s.brief && !result ? ({ first: ' · 初選', port: ' · 改選', paint: ' · 畫圖', guess: ' · 猜題' }[k] ?? '') : '') +
    '</span><b>' +
    (s.example ? '跟著看就好' : s.brief && (!s.worth || s.explain) ? '玩法說明' : s.round || '') +
    (s.worth && !s.explain ? '<span class="worth">' + (s.scoringVersion >= 10 ? '最高 ' : '') + (s.currentValue ?? s.worth) + ' 分</span>' : '') +
    (s.unlock ? ' · 抽卡題' : '') +
    '</b><time class="timer"></time></header>' +
    body +
    (s.solved && !s.void ? solved(s) : '') +
    (s.sides && !s.void ? sides(s.sides) : s.crew?.[0]?.team && (!s.brief || k === 'offer') && !s.lineup ? sides(s.crew, s.brief) : '') +
    '<div class="strip"><span>' +
    label +
    '</span>' +
    (s.crew && !s.paused && !s.crew[0]?.team ? crew(s.crew) : '') +
    (double.length ? '<strong class="double">' + double.join('　') + '</strong>' : '') +
    '<span>在線 ' +
    s.online +
    ' / ' +
    s.present +
    '</span></div></div>'
  )
}
export function cubeClock(ms, en = false) {
  const seconds = Math.ceil((cubeMaskAt - ms) / 1000)
  if (seconds <= 0) return en ? 'Hidden · Answer from memory' : '圖已遮住，憑記憶作答'
  return en ? 'Picture hides in ' + seconds + 's' : '再 ' + seconds + ' 秒遮圖'
}
export function exampleCubes(canvas, step, ms) {
  const reveal = step > 1
  const progress = step === 3 || matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, ms / 1100)
  cubes(canvas, [2,1,1,1], step === 1 ? ms / 1000 : 6, 0,
    reveal ? { progress, step: step === 3 ? 2 : Number(ms >= 2800), count: 2 } : undefined, true)
}
export function stageGraphics(s, ms, page) {
  if (s.example && s.kind === 'cube') {
    const sample = $('#stage .walkthrough canvas')
    if (sample) exampleCubes(sample, s.example, s.revealMs ?? 0)
    return
  }
  const result = s.phase === 'result'
  if (s.brief) {
    const c = $('#stage .demo-cube canvas')
    if (c) cubes(c, [2, 1, 1, 1], ms / 1000, 0)
    document.querySelectorAll('#stage [data-demo]').forEach((c, i) => {
      if (c.dataset.drawn) return
      c.dataset.drawn = '1'
      c.width = c.height = [7, 16, 96][i]
      const x = c.getContext('2d')
      x.font = c.width * 0.82 + 'px sans-serif'
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.fillText('⛵', c.width / 2, c.height * 0.55)
    })
    return
  }
  if (s.kind === 'cube') {
    const c = $('#stage canvas')
    if (c) {
      if (result && s.worth) {
        peel(c, s.heights, ms / 1000, s.revealMs ?? 0)
        return
      }
      const clock = $('#stage .cube-clock')
      if (clock && clock.textContent !== cubeClock(ms)) {
        clock.textContent = cubeClock(ms)
        clock.classList.toggle('urgent', ms >= cubeMaskAt - 3000 && ms < cubeMaskAt)
      }
      c.style.visibility = !result && s.hide && ms >= cubeMaskAt ? 'hidden' : 'visible'
      if (result && !c.dataset.reveal) c.dataset.reveal = String(performance.now())
      const split = result ? Math.min(1, (performance.now() - Number(c.dataset.reveal)) / 900) : 0
      cubes(c, s.heights, ms / 1000, split, undefined, s.scoringVersion >= 6)
    }
  }
  if (s.kind === 'intro') {
    const el = $('#story'),
      i = Math.min(2, Math.floor(ms / 4000))
    if (el && el.dataset.index !== String(i)) {
      el.dataset.index = i
      el.innerHTML = heading(story[i])
    }
  }
  if (s.kind === 'guess' && result && s.chains) {
    document.querySelectorAll('#stage canvas').forEach((c, i) => {
      if (!c.dataset.loaded) {
        picture(c, s.chains[page].images[i], false, s.scoringVersion >= 6)
        c.dataset.loaded = '1'
      }
    })
  }
  if (s.kind === 'art' && images.has(s.art) && $('#art')) {
    const tier = result ? 7 : Math.min(7, Math.floor(ms / 2000))
    if ($('#art').dataset.level === String(tier)) return
    const c = pixel(s.art, tier),
      ratio = c.width / c.height
    c.className = 'pixel'
    c.style.width = Math.min(48, 32 * ratio) + 'cqw'
    c.style.height = Math.min(32, 48 / ratio) + 'cqw'
    $('#art').dataset.level = tier
    $('#art').replaceChildren(c)
    if (s.worth && $('#pts')) {
      const pts = sceneValue(s.worth, tier) + ' 分'
      $('#pts').textContent = (s.scoringVersion >= 10 ? '目前最高 ' : '現在答對可得 ') + pts
      $('#stage .worth').textContent = (s.scoringVersion >= 10 ? '最高 ' : '') + pts
    } else if ($('#pts')) $('#pts').textContent = 100 - tier * 10 + (s.scoringVersion >= 5 ? ' 原始分' : ' 分')
  }
}
export function pageCount(s) {
  if (s.chains) return s.chains.length
  if (s.kind === 'board' || rankKinds.includes(s.kind)) return scorePages(s.players.length)
  return 1
}
// One short question per choice. The rules were already explained on the projector.
const ask = {
  mission: ['選一個秘密任務', 'Pick a secret mission'],
  pact: ['選一份密約', 'Pick a pact'],
  first: ['先選一區', 'Pick a zone'],
  port: ['要換區嗎？改選保密', 'Switch in secret?'],
  draft: ['選一位隊員', 'Draft a player'],
  offer: ['選一張卡', 'Pick a card'],
  stake: ['押多少？', 'How much to stake?'],
}
// Anyone without an action can react. The projector shows it, the game ignores it.
export const cheerBar = '<div class="cheers" role="group" aria-label="表情">' + cheers.map((c, i) => '<button type="button" data-cheer="' + i + '">' + c + '</button>').join('') + '</div>'
export function mobile(s, lang, d) {
  const k = s.kind
  const legacy = (s.scoringVersion ?? 1) === 1
  const latest = s.scoringVersion >= 3
  const miss = s.scoringVersion === 3 ? 10 : 20
  // Rooms opened on v0.4.0 or v0.5.0 keep the smaller penalty.
  const cards = { ...cardText, double: cardText.double.map((x) => x.replace('20', miss)) }
  const t = (zh, en) => (lang ? en : zh)
  const local = (pair) => esc(pair[+lang])
  const h = (a) => '<h2>' + local(a) + '</h2>'
  const text = (a) => '<p>' + local(a) + '</p>'
  const line = (a, icon = 'screen') => '<div class="status" data-icon="' + icon + '">' + local(a) + '</div>'
  const plain = (v, label, note) => ({ v, label, note })
  const namesById = (i) => s.players.find((p) => p.id === i)?.name
  const num = () =>
    '<div class="stepper"><button type="button" data-step="-1" aria-label="−1">−</button>' +
    '<input id="value" type="number" inputmode="numeric" min="0" max="99" required aria-label="Answer" value="' +
    esc(d.number) +
    '"><button type="button" data-step="1" aria-label="+1">+</button></div>'
  const sendLabel = {
    draft: ['確認選人', 'Draft player'],
    pact: ['簽下密約', 'Sign'],
    offer: ['拿這張卡', 'Take card'],
    stake: ['確認押分', 'Confirm stake'],
    first: s.scoringVersion >= 8 ? ['確認送出', 'Submit'] : ['確認席位', 'Confirm zone'],
    port: ['確認席位', 'Confirm zone'],
  }[k]
  const submit = '<div class="dock"><button class="cta" id="submit" type="submit">' + (sendLabel ? local(sendLabel) : t('確認送出', 'Submit')) + '</button></div>'
  function choices(items, mode = '') {
    return (
      '<div class="choices-live ' +
      mode +
      '">' +
      items
        .map(
          ({ v, label, note, off, look, icon }, i) =>
            '<button type="button" data-i="' +
            i +
            '" class="option' + (k === 'port' && v === s.original ? ' saved-zone' : '') + '" aria-pressed="' +
            d.selection.includes(v) +
            '" ' +
            (off ? 'disabled' : '') +
            '>' +
            (look === undefined ? '<b>' + (icon ?? letters[i] ?? i + 1) + '</b>' : '<b class="named"' + face(look) + '></b>') +
            '<span>' +
            esc(label) +
            (note ? '<em>' + esc(note) + '</em>' : '') +
            '</span></button>',
        )
        .join('') +
      '</div>'
    )
  }
  const profile = s.mine
  const turn = s.can && !s.done && !s.paused && s.phase === 'play' && !s.waiting
  let content =
    '<div class="hud">' +
    '<i class="named face"' + face(lookOf(profile)) + '></i>' +
    (profile.team >= 0 ? '<b class="team">' + esc(teamName(profile.team)) + '</b>' : '') +
    '<span class="who"><strong>' + esc(profile.name) + '</strong><small>' +
    (chapter(s, lang) ? '<span class="chapter-count">' + chapter(s, lang) + '</span>' : '') +
    local(s.scoringVersion >= 6 && s.scene === 'podium' ? titles.end : scenes[s.scene]?.title ?? titleOf(k, s.scoringVersion)) + (!s.brief && s.round ? ' ' + esc(s.round) : '') +
    '</small></span><span class="pts">' + Number(profile.score) + '<small> ' + t('分', 'pts') + '</small></span></div>'
  if (k === 'order') return content + orderPhone(s, lang)
  // Teammates act one at a time, so say plainly when this phone is the one that sends.
  if (turn && !s.brief && (k === 'draft' || k === 'offer' || s.rep || (k === 'paint' || k === 'guess')))
    content += '<p class="yours">' + (k === 'draft' && s.justJoined != null
      ? esc(namesById(s.justJoined)) + t(' 已加入，再選一位', ' joined. Pick again')
      : s.consecutive ? t('連選兩人 · 先選第一位', 'Two picks · Choose the first')
      : k === 'draft' ? t('輪到你了 · 選人再確認', 'Your turn · Pick and confirm')
      : k === 'offer' ? t('輪到你了 · 隊長選卡', 'Your turn · Captain picks')
      : k === 'paint' ? t('輪到你了 · 接棒畫圖', 'Your turn · Draw')
      : t('輪到你了 · 代表全隊送出', 'Your turn · Submit for your team')) + '</p>'
  function doubleAction() {
    if (s.armed) return text(['已宣告，下一題加倍。', 'Declared. The next question counts double.'])
    if (!s.arm) return ''
    return (
      text(['下一題由你送出。要在看題前宣告加倍嗎？', 'You submit next. Double it before seeing it?']) +
      '<button type="button" class="ability" data-use="double">' +
      local(cards.double) +
      '</button>'
    )
  }
  if (s.waiting) {
    content += '<p class="status" id="late-wait">' +
      (s.waiting === 'draft'
        ? t('已加入，個人賽即將結束，請等候分隊。', 'You’re in. The solo rounds are ending. Wait for teams.')
        : t('已加入，從下一個完整回合開始作答。', 'You’re in. Start playing next round.')) +
      '</p>'
  }
  function roleText() {
    const { leg, last } = s.role
    if (leg < 0) return t('這輪你當啦啦隊', 'You cheer this time')
    return leg === last ? t('你是最後一棒，負責猜', 'You guess at the end') : t('你是第 ' + (leg + 1) + ' 棒，負責畫', 'You are artist ' + (leg + 1))
  }
  if (s.worth && !s.done && !s.explain && s.phase === 'play') content += '<p class="prize">' +
    (s.scoringVersion >= 10
      ? k === 'first' || k === 'port' ? t('同區先選分高 · 最高 ', 'Earlier picks score more in each zone · Up to ')
      : k === 'paint' ? t('末棒猜對最高 ', 'Final guess up to ') : t('越早答對分越高 · 最高 ', 'Earlier correct answers earn more · Up to ')
      : s.currentValue || s.artGains ? t('現在答對 ', 'Worth ') : t('本題最高 ', 'Up to ')) +
    '<b>' + (s.currentValue ?? s.worth) + '</b>' + t(' 分', ' pts') + '</p>'
  if (s.brief && s.scoringVersion >= 6) {
    if (s.example) return content + exampleView(s, lang)
    const [,title,...steps] = chapterFor(k, s.scoringVersion)
    if (s.role) content += '<p class="yours">' + roleText() + '</p>'
    if (k === 'draft' && s.teams.some(t => t.ids[0] === profile.id))
      content += '<p class="yours">' + t('你是隊長，請準備選人', 'Captain, get ready to pick') + '</p>'
    return content + '<div class="lesson">' + (s.explain ? h(title) + steps.map(x => text(x)).join('') : h(s.readPrompt ?? prompt(s))) +
      '</div>' + line(['提示音響起後開始。', 'Wait for the starting sound.'])
  }
  if (s.scene && s.scoringVersion >= 6) return content + h(s.scene === 'podium' ? ['今夜揭榜', 'Final standings'] : ['個人戰 → 選秀 → 團隊戰', 'Solo → Draft → Teams']) +
    text(['個人分加隊伍分，最高 600 分。', 'Your solo score plus your team score. Up to 600 points.']) + line(['請看大螢幕', 'Watch the screen'])
  if (s.hints) content += '<aside class="shared-phone">' + s.hints.map(x => text(x)).join('') + '</aside>'
  if (s.brief) {
    // Captains and teammates may look at their three cards early. There is nothing to press yet.
    if (s.offer?.length)
      content += '<ul class="mates hand">' + s.offer.map((key) => '<li>' + shortCards[key][+lang] + '</li>').join('') + '</ul>'
    if (s.role) content += '<p class="yours">' + roleText() + '</p>'
    if (k === 'draft') {
      const team = s.teams.find(t => t.ids[0] === profile.id)
      content += '<p class="yours">' + (team
        ? t('你是 ' + teamName(team.id) + ' 隊隊長', 'You captain Team ' + teamName(team.id))
        : t('等候隊長選人', 'Wait for the captains to pick')) + '</p>'
    }
    const lesson = {
      paint: ['你畫我猜，一棒傳一棒。', 'Draw it, pass it on.', '輪到你時手機會亮。沒輪到別看隊友的手機，也別說出答案。', 'Your phone lights up on your turn. Keep the answer to yourself.'],
      draft: ['隊長輪流選人。', 'Team draft', '每手 8 秒，看到「輪到你了」就選人並確認。灰色名字受男女名額限制，超時自動代選。', 'Confirm a pick in 8 seconds.'],
      pact: ['三份密約，選一份。', 'Three pacts. Pick one.', '守護只免除押分損失。加碼機率不變，贏的分數翻倍。陷阱能搶領先者的分數。', 'Shield covers wager losses only. Boost doubles gains at the same odds. Trap takes points from a leader.'],
      side: ['自己選一個答案。', 'Pick one answer.', '經文沒說的事，可以選「沒交代」。送出後不能改。', '“Not stated” can be correct. You cannot change a submitted answer.'],
      cube: ['從最底層開始數。', 'Count from the bottom.', '每根柱子都堆滿。看不見的方塊也算，最後填總數。', 'No gaps under a cube. Include hidden cubes and enter the total.'],
      first: ['想辦法別跟人擠。', 'Avoid the crowd.', '15 秒內先選一區。沒選不能改選，本輪 0 分。談判時可秘密換一次，最終超額的區域得 0 分。', 'Pick a zone. When counts appear, talk and switch once. An overcrowded zone scores zero.'],
      bible: ['有線索就念給隊友聽。', 'Got a clue? Read it aloud.', '全隊一起猜。只有看到「輪到你了」的人能送出。', 'Solve it together. Only the phone showing “Your turn” submits.'],
      offer: ['一隊只有一張卡。', 'One card per team.', '答對的隊從四種能力抽三張，由隊長選一張。其他隊隨機拿一張。', 'Captains of correct teams choose. Others draw at random. Use the card before guessing a painting.'],
      art: ['越早答對，分數越高。', 'Score more by answering early.', '每兩秒變清楚一點。答錯 0 分。卡片一按就用掉，須在送出前使用。', 'The image sharpens every two seconds. A miss scores zero. Play a card before submitting.'],
      stake: ['最後一題，自己決定。', 'Your final call.', '手機選押分比例，系統抽輸贏。沒押也會結算密約。', 'Choose a stake. Pacts still apply if you skip.'],
    }[k]
    if (lang && briefs[k] && s.scoringVersion >= 5) {
      // The projector speaks Chinese only, so an English phone carries the same rules in full.
      const b = briefs[k](s)
      return content + '<div class="lesson full">' + h(b.title) + '<ol>' + b.steps.map((x) => '<li>' + local(x) + '</li>').join('') + '</ol>' +
        (b.extra ?? []).map(([name, detail]) => '<p><strong>' + esc(name) + '</strong> ' + esc(detail) + '</p>').join('') +
        (b.example ? text(b.example) : '') + '</div>' + line(['', 'Listen first. Nothing to pick yet.'])
    }
    if (lesson) content += '<div class="lesson">' + h(lesson) + text(lesson.slice(2)) + '</div>'
    return content + line(['先看大螢幕聽說明，還不用選。', 'Listen first. Nothing to pick yet.'])
  }
  if (s.paused) return content + line(['主持人暫停中', 'Paused by host'], 'pause')
  if (s.waiting && s.phase !== 'result') return content
  // The projector's subtitles are Chinese, so an English phone follows the film in English.
  if (s.scene && lang && s.phase === 'play')
    return content + '<p id="caption" aria-live="polite"></p>' + line(['', 'Watch the big screen'])
  if (s.scene === 'intro' && s.scoringVersion >= 5)
    return content + '<div class="lesson">' + h(['最後，總分最高的人獲勝。','Highest final score wins.']) +
      text(['個人戰 → 選秀分隊 → 團隊戰 → 各自押分。保留個人分，隊分同額加給每位隊員。', 'Solo → Team draft → Team play → Wager. Keep your solo points. Each teammate adds the same team score.']) + '</div>' +
      line(['先看大螢幕，現在不用作答。', 'Watch the screen. No action yet.'])
  if (s.scene) return content + line(['請看大螢幕', 'Watch the big screen'])
  if (s.stored) return content + line(['畫作已封存，等各隊一起猜。', 'Drawing saved. All teams guess together.'], 'wait')
  if (s.phase === 'retry' && s.scoringVersion >= 12)
    return content + line(s.done ? ['已收到，請等候其他隊伍。', 'Received. Waiting for the other teams.']
      : ['這一棒尚未收到，請等候主持人處理。', 'Missing submission. Wait for the host.'], 'wait')
  if (s.skipped)
    return content + line(['本隊略過這輪傳畫，得 0 分。', 'Your team skipped this relay and scored 0.']) + doubleAction()
  if (s.void) return content + line(['本題已取消', 'Question voided']) + doubleAction()
  if (rankKinds.includes(k)) {
    const f = s.final
    const wager = s.wager ?? f
    if (wager && profile.pact) {
      const { kind, name } = profile.pact
      const [icon, label] = pacts[kind]
      const { amount, mult, delta } = wager
      const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)
      const draw = riskDelta(amount, mult)
      let effect = ''
      if (kind === 'shield' && draw < 0)
        effect = t('守護生效，免扣 ' + -draw + ' 分', 'Shield saved ' + -draw + ' pts')
      if (kind === 'boost' && draw > 0)
        effect = t('加碼生效，額外 +' + draw + ' 分', 'Boost added +' + draw + ' pts')
      if (kind === 'trap')
        effect = (wager.sprung ? t('陷阱成功，+20 分', 'Trap hit, +20 pts') : t('陷阱落空', 'Trap missed')) + ' · ' + esc(name)
      content += '<section class="settlement"><strong>' + icon + ' ' + local(label) + '</strong>' +
        (amount
          ? '<p>' + t('押了 ' + amount + ' 分，抽中 ', 'Staked ' + amount + ' pts, drew ') +
            signed(Math.round((mult - 1) * 100)) + '% → ' + signed(draw) + t(' 分', ' pts') + '</p>'
          : text(['沒有押分，不抽籤。', 'No stake, no draw.'])) +
        (effect ? '<p>' + effect + '</p>' : '') +
        '<b>' + t('押分實得 ', 'Net wager ') + signed(delta) + t(' 分', ' pts') + '</b>' +
        (wager.trapped ? text(['有人對你設了陷阱，−20 分', 'Someone trapped you, −20']) : '') + '</section>'
    }
    if (f && s.teams.length > 1)
      content +=
        '<p>' +
        t('隊伍排名', 'Team standings') +
        '　' +
        s.teams
          .slice()
          .sort((a, b) => b.score - a.score)
          .map((team) => teamName(team.id) + ' ' + team.score)
          .join(' · ') +
        '</p>'
    if (f && profile.mission) content += text(profile.mission)
    if (f)
      content +=
        '<div class="report"><i class="named face"' + face(lookOf(profile)) + '></i><strong>' +
        t('第 ' + f.rank + ' 名', 'No. ' + f.rank) + '</strong><span>' + profile.score + t(' 分', ' pts') + '</span><em>' +
        (f.chapters?.length ? t('「', '“') + award(f.chapters)[+lang] + t('」', '”') : '') + '</em>' +
        (f.chapters ?? [])
          .map(([key, n, max]) => '<div style="--fill:' + n / max + '"><small>' + local(titleOf({ port: 'first', guess: 'paint' }[key] ?? key, s.scoringVersion)) + '</small><b>' + n + '</b></div>')
          .join('') +
        // A host on an older release sends no chapter scores to draw.
        (f.chapters?.length ? '<button type="button" id="keep">' + t('存成戰報圖片', 'Save my card') + '</button>' : '') + '</div>' +
        text(['個人 ' + f.personal + '　團隊 ' + f.team, 'Individual ' + f.personal + '　Team ' + f.team]) +
        (profile.pact || s.scoringVersion >= 6 ? '' : text(
          f.amount
            ? [
                '押了 ' + f.amount + ' 分，' + (f.delta < 0 ? '輸 ' : '贏 ') + Math.abs(f.delta) + ' 分',
                'Staked ' + f.amount + ', ' + (f.delta < 0 ? 'lost ' : 'won ') + Math.abs(f.delta),
              ]
            : ['沒有押分，押分輸贏為 0。', 'No stake. No wager gain or loss.'],
        )) +
        (s.scoringVersion >= 5 ? '' : text(['秘密任務 +' + f.bonus, 'Secret mission +' + f.bonus]))
    if (s.nextChapter)
      content += text([(s.midway ? '繼續' : '下一關') + ' · ' + titleOf(s.nextChapter, s.scoringVersion)[0],
        (s.midway ? 'Continue' : 'Up next') + ' · ' + titleOf(s.nextChapter, s.scoringVersion)[1]])
    const me = s.players.find((p) => p.id === profile.id)
    if (!f && me)
      content += '<div class="earned place"><strong>' + Number(me.rank) + '</strong><span>' +
        t('目前名次 / 共 ' + s.players.length + ' 人', 'Your rank of ' + s.players.length) + '</span></div>'
    return (
      content +
      '<div class="ranks">' +
      s.players
        .map(
          (p) =>
            '<div class="r' + Number(p.rank) + (p === me ? ' me' : '') + '"><span>' +
            Number(p.rank) +
            '　<bdi class="named"' + face(lookOf(p)) + '>' +
            esc(p.name) +
            '</bdi></span><b>' +
            Number(p.score) +
            '</b></div>',
        )
        .join('') +
      '</div>'
    )
  }
  if (k === 'teams')
    return (
      content +
      '<div class="crest" aria-hidden="true">' + esc(teamName(profile.team)) + '</div>' +
      h(['你在 ' + teamName(profile.team) + ' 隊', 'You are on team ' + teamName(profile.team)]) +
      availability(s.teams[profile.team], lang) +
      '<p>' + t('隊長排第一位，請坐在一起。個人分保留，每人都加上同樣的隊分。', 'Captain first. Sit together. Keep solo points and add the same team score.') + '</p><ul class="mates">' +
      s.teams[profile.team].ids.map((i) => '<li' + (i === profile.id ? ' class="me"' : '') + '><bdi class="named"' + face(lookOf(s.players.find((p) => p.id === i))) + '>' + esc(namesById(i)) + '</bdi></li>').join('') +
      '</ul>'
    )
  const pactLine = () => {
    const p = profile.pact
    if (!p) return ''
    const [icon, name, note] = pacts[p.kind]
    return '<p class="pact-line">' + icon + ' ' + local(name) + (p.name ? t('：', ': ') + esc(p.name) : '') + '<small>' + local(note) + '</small></p>'
  }
  const artHand = k === 'art' && s.scoringVersion >= 5
  if (artHand) {
    const held = profile.cards?.[0]
    if (s.used) {
      content += '<p class="spent">' + t('本題已使用 · ', 'Used this round · ') + local(shortCards[s.used]) + '</p>'
    } else if (held) {
      const name = local(shortCards[held])
      const expired = s.lastArt && (s.phase !== 'play' || s.done)
      const playable = turn && s.allowed?.includes(held)
      const label = expired
        ? name + t(' 未使用，已到期', ' unused · expired')
        : (playable ? t('按下即消耗 · ', 'Use now · ') : t('本隊持有 · ', 'Team holds · ')) + name + ' ×1' +
          (s.lastArt ? t(' · 最後一幅', ' · Last painting') : '') +
          (held === 'focus' && !s.done && s.phase === 'play' ? '<span id="focus-window">' + t(' · 前 14 秒', ' · First 14s') + '</span>' : '')
      content += playable
        ? '<div class="row"><button type="button" class="ability" data-use="' + esc(held) + '">' + label + '</button></div>'
        : '<p class="inventory">' + label + '</p>'
    }
  }
  if (k === 'pact' && s.phase === 'result') return content + pactLine() + line(['密約簽好了，別說出去。', 'Signed. Keep it secret.'], 'check')
  if (s.phase === 'result') {
    if (profile.mission) content += text(profile.mission)
    if (k === 'port' && Number.isInteger(s.value)) {
      const zone = letters[s.value], n = s.counts?.[s.value], limit = s.limits?.[s.value]
      content += limit != null && n > limit
        ? text([zone + ' 區 ' + n + ' 人搶 ' + limit + ' 席，超額，全區 0 分。',
            'Zone ' + zone + ' · ' + n + ' players for ' + limit + (limit === 1 ? ' seat' : ' seats') + '. Over capacity, everyone scores 0.'])
        : text(['最終選擇 · ' + zone + ' 區', 'Final choice · Zone ' + zone])
    }
    if (s.gain != null) {
      if (s.answerRank) content += text(k === 'port'
        ? ['同區第 ' + s.answerRank + ' 位選定', 'Pick no. ' + s.answerRank + ' in this zone']
        : ['第 ' + s.answerRank + (profile.team >= 0 ? ' 隊答對' : ' 位答對'), 'Correct answer no. ' + s.answerRank])
      const earned = s.awarded ?? s.gain
      const mood = earned > 0 ? 'win' : earned < 0 ? 'loss' : 'none'
      content +=
        '<div class="earned ' + mood + '"><strong>' + (earned > 0 ? '+' : earned < 0 ? '−' : '') + Math.abs(earned) + '</strong><span>' +
        local(s.awarded == null ? ['原始分', 'Raw points'] : ['本題實得', 'Points earned']) + '</span></div>'
      if (s.place) {
        const change = s.movement > 0 ? '▲ ' + s.movement : s.movement < 0 ? '▼ ' + -s.movement : t('持平', 'No change')
        content += '<p class="my-place">' + t('目前第 ' + s.place + ' 名', 'Rank ' + s.place) + ' · ' + change +
          (s.speedPercent ? '<br>' + t('速度計分 · 可得分數 × ', 'Speed · tier value × ') + s.speedPercent + '%' : '') + '</p>'
      }
      if (k === 'art' && s.scoringVersion >= 5 && s.gain !== earned)
        content += text(['原始分 ' + s.gain + '，按整關平均計入隊分。', 'Raw score ' + s.gain + ', averaged across the chapter.'])
      else if (s.gain !== earned)
        content += text([
          '原始分 ' + s.gain + '，按關卡上下限換算。',
          'Raw score ' + s.gain + ', scaled within the chapter limits.',
        ])
    }
    if (s.options || s.word || k === 'memory' || k === 'cube') {
      const fact = (name, pair, cls) =>
        '<div class="' + cls + '"><small>' + local(name) + '</small><strong>' + local(pair) + '</strong></div>'
      content += '<div class="facts">' + fact(['正解', 'Answer'], answerText(s), 'right')
      if (k === 'cube') {
        const answered = Number.isInteger(s.value)
        const value = answered ? [String(s.value), String(s.value)] : ['未作答', 'No answer']
        content += fact(['你填的', 'Your count'], value, s.correct ? 'right' : 'wrong')
      }
      if (k === 'guess' && s.worth && s.value)
        content += fact(['隊伍答案','Team guess'], [s.value, s.value], s.correct ? 'right' : 'wrong')
      if (Number.isInteger(s.value) && s.options)
        content += fact(['已選', 'Your pick'], s.options[s.value], s.value === s.key ? 'right' : 'wrong')
      content += '</div>'
    }
    if (s.why) content += text(s.why)
    if (s.source) content += text(s.source)
    if (s.ref) content += '<strong>' + esc(refIn(s.ref, lang)) + '</strong>'
    if (s.verse === 'NIV-TOC')
      content +=
        '<a target="_blank" rel="noopener" href="https://www.biblegateway.com/versions/New-International-Version-NIV-Bible/">' +
        t('查看 NIV 目錄', 'NIV book list') +
        ' ↗</a>'
    else {
      for (const { ref, label } of scriptureLinks(s.verse, s.ref))
        content +=
          '<a target="_blank" rel="noopener" href="https://www.bible.com/' +
          (lang ? 'bible/111/' + esc(ref) + '.NIV' : 'zh-TW/bible/compare/' + esc(ref)) +
          '">' +
          t('對照經文 ', 'Read NIV ') +
          esc(label) +
          ' ↗</a>'
    }
    if (s.unlock)
      content += text(
        s.correct
          ? ['答對！下一步由隊長選卡。', 'Correct! Your captain picks a card next.']
          : s.gift
            ? ['沒答對，隨機拿到一張：' + (s.scoringVersion >= 5 ? shortCards : cards)[s.gift][0],
              'Missed. Your random card: ' + (s.scoringVersion >= 5 ? shortCards : cards)[s.gift][1]]
            : ['這題未取得卡片。', 'No card earned this time.'],
      )
    // The random gift was just appended to the hand and announced above.
    const hand = s.unlock && s.gift && profile.cards?.at(-1) === s.gift ? profile.cards.slice(0, -1) : profile.cards
    if (hand?.length && !artHand && !(k === 'guess' && latest)) {
      if (k === 'offer' && s.scoringVersion >= 5)
        content += text(['本隊持有 · ' + shortCards[hand[0]][0] + ' ×1', 'Team holds · ' + shortCards[hand[0]][1] + ' ×1'])
      else content += text([0, 1].map((i) => hand.map((key) => cards[key][i]).join(' · ')))
    }
    content += doubleAction()
    return content + line(s.scoringVersion >= 6 ? ['即將自動進入下一段', 'Continuing automatically'] : ['等待下一步', 'Waiting for host'], 'wait')
  }
  if (s.phase !== 'play') return content + line(['已收題，請看大螢幕', 'Closed. Watch the screen.'])
  if (k === 'intro') return content + line(['請看大螢幕', 'Watch the big screen'])
  if (s.done && d.receipt) content += '<p class="receipt" role="status">' + t('已送出 · ', 'Submitted · ') + esc(d.receipt) + '</p>'
  if (s.scoringVersion >= 10 && s.done && (s.lockedValue != null || s.pts))
    return content + line(['已收到，結算時依答對順序給分。', 'Received. Points depend on correct answer order.'], 'check')
  if (s.done && s.lockedValue != null)
    return content + line(['已收到，答對可得 ' + s.lockedValue + ' 分', 'Received. Worth ' + s.lockedValue + ' pts if correct.'], 'check')
  if (s.done && s.pts && s.artGains) {
    const worth = s.artGains[(100 - s.pts) / 10]
    return content + line(['已收到，答對可得 ' + worth + ' 分', 'Received. Worth ' + worth + ' pts if correct.'], 'check')
  }
  if (s.done && s.pts)
    return content + line(['已收到，答對可得 ' + s.pts + ' 原始分', 'Received. Worth ' + s.pts + ' raw points if right.'], 'check')
  if (k === 'port' && !Number.isInteger(s.original))
    return content + line(s.scoringVersion >= 8 ? ['剛才沒選位子，這輪沒有分數。下一輪再選。', 'You missed the first pick. Try again next round.'] : ['未初選，不能改選，本輪 0 分。', 'No initial pick. No switch and zero points this round.'])
  if (s.done && k === 'first') return content + line(['已收到。等人數公布後，你還能換一次。', 'Received. You may switch once when the counts appear.'], 'check')
  if (s.done) return content + line(['已收到，請等待揭曉', 'Received. Waiting for results.'], 'check')
  if (s.offer?.length === 0)
    return (
      content +
      line(
        latest
          ? ['你們已拿到隨機卡，等其他隊選卡', 'You have a random card. Others are choosing.']
          : ['本輪沒有抽卡資格', 'No card this round'],
      )
    )
  if (s.used === 'retry' && s.disabled?.length)
    content += text([
      '第一次未答對，請在倒數結束前再選一次。',
      'First try missed. Choose again before time runs out.',
    ])
  if (s.unlock)
    content += text(
      latest
        ? ['抽卡題。答對三選一，沒答對隨機一張。', 'Card question. Pick one of three if right, random if not.']
        : ['本題答對可選能力卡', 'Correct answer unlocks a card'],
    )
  if (s.clues?.length) content += '<aside class="tip"><b>' + t('把線索念給隊友聽', 'Read this to your team') + '</b>' + s.clues.map(text).join('') + '</aside>'
  if (s.used && !artHand)
    content += text(
      s.used === 'double' ? ['本題加倍，沒答對扣 ' + miss + ' 分。', 'Double. Lose ' + miss + ' on a miss.'] : cards[s.used],
    )
  if (s.peek) {
    const picks = s.peek.map((n, i) => letters[i] + ' ' + n).join('　')
    content += text(['他隊已選　' + picks, 'Other teams　' + picks])
  }
  if (s.reading) content += '<p class="reading">' + esc(refIn(s.reading, lang)) + '</p>'
  if (s.hint) content += '<aside class="tip"><b>' + t('你的提示', 'Your hint') + '</b>' + text(s.hint) + '</aside>'
  if (s.ref) content += '<strong>' + esc(refIn(s.ref, lang)) + '</strong>'
  if (k === 'offer' && s.offer?.length && !s.can)
    content += text([0, 1].map((i) => s.offer.map((key) => shortCards[key][i]).join(' · ')))
  if (!s.can && s.role && (k === 'paint' || k === 'guess'))
    return content + '<p class="rep">' + roleText() + '</p>' +
      line(
        s.role.leg > s.leg
          ? ['還沒輪到你。別看隊友的手機！', 'Not yet. No peeking at your teammate!']
          : !s.rep
            // Nobody can stand in, so the team needs this player back before time runs out.
            ? ['這一棒的隊友斷線了，請他打開遊戲頁重新連線。', 'The teammate on this leg is offline. Ask them to reopen the game page.']
          : ['現在是 ' + s.rep + (k === 'guess' ? ' 在猜' : ' 在畫') + '，別說出答案！', s.rep + (k === 'guess' ? ' is guessing' : ' is drawing') + '. Say nothing!'],
        'wait',
      )
  if (!s.can) {
    if (k === 'draft') {
      const mine = profile.team
      return content + h(prompt(s)) +
        '<p class="rep">' + (mine >= 0 ? t('你在 ' + teamName(mine) + ' 隊', 'You are on team ' + teamName(mine)) : t('你還在等待被選', 'Waiting to be picked')) + '</p>' +
        '<ul class="draft-list">' + s.teams.map(team =>
          '<li' + (team.id === mine ? ' class="me"' : '') + '><b>' + teamName(team.id) + '</b><span>' +
          team.ids.map(id => '<bdi' + (id === profile.id ? ' class="self"' : '') + '>' + esc(namesById(id)) + '</bdi>').join(' · ') +
          '</span></li>').join('') + '</ul>'
    }
    if (s.options && k !== 'guess') {
      if (s.rep) content += '<p class="rep">' + local(['由 ' + s.rep + ' 提交，一起討論', s.rep + ' submits. Talk it over.']) + '</p>'
      content += h(prompt(s))
    }
    if (s.focus) content += '<img id="focus" class="answerpic" alt="">'
    if (s.options && k !== 'guess')
      content +=
        '<ol type="A" class="readonly">' +
        s.options
          .map(
            (pair, i) =>
              '<li><b>' + letters[i] + '</b>' + (s.disabled?.includes(i) ? '<del>' + local(pair) + '</del>' : local(pair)) + '</li>',
          )
          .join('') +
        '</ol>'
    return (
      content +
      (s.options && k !== 'guess' ? '' : h(prompt(s))) +
      (s.options && k !== 'guess' && s.rep
        ? ''
        : line(s.rep ? ['由 ' + s.rep + ' 提交', 'Submitting: ' + s.rep] : ['請看大螢幕', 'Watch the screen'], s.rep ? 'wait' : 'screen'))
    )
  }
  if (s.allowed?.length && !artHand)
    content +=
      '<div class="row">' +
      s.allowed
        .map(
          (key) =>
            '<button type="button" class="ability" data-use="' +
            esc(key) +
            '">' +
            t('按下即消耗 · ', 'Use now · ') +
            shortCards[key][+lang] +
            '</button>',
        )
        .join('') +
      '</div>'
  if (k === 'art' && !s.pts && !latest)
    return (
      content +
      h(prompt(s)) +
      '<img id="focus" class="answerpic" alt="">' +
      text(['鎖定後有五秒作答。', 'Answer within five seconds of locking.']) +
      '<button class="cta" type="button" id="freeze"></button>'
    )
  if (k === 'art' && latest) {
    if (s.focus) content += '<img id="focus" class="answerpic" alt="">'
    content += text(['越早答對分越高，以收件時間為準。', 'Earlier is better. Scored on receipt.'])
  } else if (k === 'art' && s.pts) content += '<strong>' + Number(s.pts) + ' pts</strong>'
  if (k === 'paint') {
    if (s.image)
      return (
        content +
        h(['看 6 秒，記住它！', 'Six seconds. Memorize it!']) +
        '<canvas width="500" height="500"></canvas>'
      )
    return (
      content +
      h(s.prompt ? ['畫出「' + s.prompt[0] + '」', 'Draw: ' + s.prompt[1]] : ['憑記憶重畫', 'Redraw from memory']) +
      '<canvas width="500" height="500"></canvas>' + (s.worth ? drawingTools(lang, d) : '') +
      '<div class="tools"><button type="button" id="undo">' +
      t('復原', 'Undo') +
      '</button><button type="button" id="wipe">' + t('全部清除', 'Clear') + '</button></div><p class="note">' +
      t('不能寫字、數字或注音', 'No letters or numbers') + (s.worth ? t('。最後 1.5 秒自動送出。', '. Auto-submit at 1.5s.') : '') + '</p>' +
      submit
    )
  }
  if (s.image) content += '<canvas width="500" height="500"></canvas>'
  if (s.letters) {
    const n = s.letters[+lang]
    return content + '<div class="guess-send"><label class="type-answer">' + t('答案共 ' + n + ' 字', n + ' letters, excluding spaces') +
      '<input id="guessText" maxlength="48" required autocomplete="off" enterkeyhint="send" placeholder="' +
      t('輸入你的答案', 'Type your guess') + '" value="' + esc(d.guess ?? '') + '"></label>' + submit + '</div>'
  }
  content += h(k === 'pact' && d.trap ? ['要對誰設陷阱？', 'Set a trap for whom?'] : ask[k] && !legacy ? ask[k] : prompt(s))
  if (k === 'cube') {
    if (s.hide) content += '<p class="cube-clock">' + cubeClock(s.duration - s.left, lang) + '</p>'
    return content + num() + submit
  }
  let items = [],
    mode = ''
  if (k === 'pact') {
    if (d.trap) {
      content += '<button type="button" id="untrap">' + t('← 換別的密約', '← Other pacts') + '</button>'
      items = s.rivals.map((p) => ({ ...plain(p.id, p.name), look: p.look }))
    } else
      items = Object.entries(pacts).map(([v, [icon, name, note]]) => ({ ...plain(v, local(name), local(note)), icon }))
  }
  if (k === 'mission') {
    items = [
      plain(
        'observe',
        legacy
          ? t('觀察者 · 方塊、記憶各對一題', 'Observer · Solve a cube and a memory puzzle')
          : s.scoringVersion >= 4
            ? t('觀察者 · 方塊、記憶各最多錯一題，只剩一題時須答對', 'Observer · At most one miss each in Cube and Memory. Get a lone question right.')
            : t(
                '觀察者 · 方塊、記憶各答對至少一半',
                'Observer · Get at least half right in both Cube and Memory',
              ),
      ),
      plain(
        'risk',
        legacy
          ? t('冒險者 · 在 A 或 B 區得分兩次', 'Explorer · Score twice at A or B')
          : t('冒險者 · 席位爭奪得分兩次，至少一次在 A 或 B', 'Explorer · Score twice in Limited Seats, once in A or B'),
      ),
      ...s.targets.map(([id, n]) => plain(id, t('預測前 25% · ', 'Predict top 25% · ') + n)),
    ]
  }
  if (k === 'memory') {
    mode = 'numpad'
    items =
      s.mode === 0 || s.mode === 2
        ? Array.from({ length: 9 }, (_, i) => plain(i, i + 1))
        : icons.map((a, i) => plain(i, a[+lang]))
    if (s.mode === 3) content += '<p id="order"></p>'
  }
  if (k === 'first' || k === 'port') content += '<p class="zone-step">' +
    (k === 'first' ? t('1 / 2　初選', '1 / 2　Choose') : t('2 / 2　保留或改選', '2 / 2　Stay or switch')) + '</p>'
  if (k === 'first') content += text(['選一區，再按「確認送出」。看完人數可換一次。', 'Choose a zone and submit to get a seat. You can switch once later.'])
  if (k === 'port' && Number.isInteger(s.original))
    content += text(s.scoringVersion >= 10 ? ['已保留 ' + letters[s.original] + ' 區。留下不用按，換區排在新區最後。', 'Zone ' + letters[s.original] + ' saved. Stay without tapping or switch to join the back of a new queue.'] : ['已保留 ' + letters[s.original] + ' 區，不換就不用按。', 'Zone ' + letters[s.original] + ' saved. Do nothing to stay.'])
  if (k === 'first' || k === 'port')
    items = (s.pays ?? ports).map((v, i) =>
      plain(
        i,
        (k === 'port' && i === s.original ? t('已保留 · ', 'Saved · ') : '') + (s.scoringVersion >= 10 ? t('最高 ', 'Up to ') : '') + v + t(' 分', ' pts'),
        (s.initial ? t('初選 ' + s.initial[i] + ' 人 · 名額 ', 'Initial ' + s.initial[i] + ' · limit ') : t('名額 ', 'Limit ')) +
          (s.limits[i] ?? '∞'),
      ),
    )
  if (k === 'stake') {
    content += pactLine()
    if (legacy) content += text(legacyStake)
    else if (s.scoringVersion < 5) content += text(['下方分數未含秘密任務獎勵。', 'Totals exclude secret mission bonuses.'])
    items = s.stakes.map((n) => {
      const amount = Math.round((n * profile.score) / 100)
      const swing = Math.round(amount / 2)
      const loss = profile.pact?.kind === 'shield' ? 0 : swing
      const win = profile.pact?.kind === 'boost' ? swing * 2 : swing
      return plain(
        n,
        n === 0
          ? t('不押', 'Stake nothing')
          : n + '%',
        n === 0
          ? ''
          : legacy ? t(amount + ' 分，最多 ±', amount + ' pts, up to ±') + amount
          : t('押 ' + amount + ' 分 · 最多贏 ' + win + '，最多輸 ' + loss,
              'Stake ' + amount + ' · Win up to ' + win + ', lose up to ' + loss) +
            t('（', ' (') + (profile.score - loss) + '–' + (profile.score + win) + t(' 分）', ' pts)'),
      )
    })
  }
  if (k === 'draft') {
    const limit = s.blockedGender === 'm' ? t('男生名額已滿', 'Male slots full')
      : s.blockedGender === 'f' ? t('女生名額已滿', 'Female slots full') : t('比例限制', 'Balance limit')
    items = s.free.map((i) => ({
      ...plain(i, namesById(i), s.scoringVersion >= 12 && !s.players.find(p => p.id === i).online
        ? t('待回座', 'Offline') : s.legal.includes(i) ? '' : limit),
      off: !s.legal.includes(i),
      look: lookOf(s.players.find((p) => p.id === i)),
    }))
  }
  if (k === 'offer') items = s.offer.map((key) => plain(key, shortCards[key][+lang], shortCards[key][2 + lang]))
  if (s.options) items = s.options.map((a, i) => ({ ...plain(i, a[+lang]), off: s.disabled?.includes(i) }))
  d.items = items
  return content + choices(items, k === 'offer' ? 'offers' : mode) + submit
}
