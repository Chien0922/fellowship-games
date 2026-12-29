import { cinema } from './cinema.js'
import { scenes } from './story.js'
import { cards as cardText, scriptureLinks } from './deck.js'
import { teamName } from './draft.js'
import { picture, cubes, pixel } from './graphics.js'
export const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const $ = (s) => document.querySelector(s)
const bi = ([a, b]) => esc(a) + '<span class="en">' + esc(b) + '</span>'
export const emblem =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 0 28 16 16 32 4 16Z M16 3 6.3 16 16 29 25.7 16Z M16 6Q17 15 23 16Q17 17 16 26Q15 17 9 16Q15 15 16 6Z"/></svg>'
export const mark = '<span class="brand">' + emblem + '天選之夜</span>'
export const art = '<img class="art" src="./spotlight.svg" alt="">'
export const titleBlock = '<section><h1>天選之夜</h1><div class="wordmark">THE CHOSEN NIGHT</div></section>'
export const story = [
  ['燈光亮起，先選一個秘密任務。', 'Lights up. Choose your secret mission.'],
  [
    '前半場的對手，可能成為你的隊友。',
    'Your rivals may soon be your teammates.',
  ],
  ['最後一次選擇，留給你自己。', 'The final call is yours alone.'],
]
export const titles = {
  intro: ['序章', 'Prologue'],
  mission: ['秘密任務', 'Secret mission'],
  cube: ['透視方塊', 'Cube count'],
  side: ['選邊站', 'Take a side'],
  watch: ['瞬間記憶', 'Flash memory'],
  memory: ['記憶作答', 'Recall'],
  first: ['席位爭奪', 'Limited seats'],
  port: ['改選或留下', 'Switch or stay'],
  rank: ['個人排名', 'Individual standings'],
  draft: ['隊長選秀', 'Team draft'],
  teams: ['隊伍就位', 'Meet your team'],
  bible: ['經文解碼', 'Bible clues'],
  offer: ['能力三選一', 'Pick a card'],
  art: ['名畫追焦', 'Art in focus'],
  paint: ['傳畫接力', 'Drawing relay'],
  guess: ['猜畫', 'Guess'],
  mix: ['全能挑戰', 'Mixed challenge'],
  standings: ['暫定排名', 'Standings'],
  stake: ['最後抉擇', 'Final call'],
  reveal: ['風險揭曉', 'Returns'],
  end: ['今夜揭榜', 'Final results'],
}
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
const pair = (n) => [String(n), String(n)]
const heading = (q) =>
  '<h2 class="' + (q[0].length > 25 || q[1].length > 66 ? 'long' : '') + '">' + bi(q) + '</h2>'
const rankKinds = ['rank', 'standings', 'reveal', 'end']
const names = (s, t) =>
  t.ids
    .map((i) => s.players.find((x) => x.id === i)?.name)
    .map(esc)
    .join('　')
const table = (s) =>
  '<div class="roster">' +
  s.teams.map((t) => '<div><b>' + teamName(t.id) + '　</b>' +
    t.ids.map((id) => '<bdi>' + esc(s.players.find((p) => p.id === id)?.name) + '</bdi>').join('　') +
    '</div>').join('') +
  '</div>'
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
    case 'mission':
      return ['在手機上選一個秘密任務，達成加 60 分。', 'Choose a secret mission for a 60-point bonus.']
    case 'cube':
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
      if (s.double)
        return ['最後一輪，分數加倍。超過名額，該區全員零分。', 'Last round pays double. Over capacity scores zero.']
      return ['選一區。超過名額，該區全員零分。', 'Pick a zone. Too many picks? Everyone there scores zero.']
    case 'port':
      if (s.pays)
        return [
          '看看各區人數。可以談判、改選一次，沒改就留下。',
          'Bluff or negotiate. Switch once, or do nothing to stay.',
        ]
      return [
        '改選一次，或留下。沒改就維持原選。',
        'Switch once or keep your first pick. No action means stay.',
      ]
    case 'draft':
      return [teamName(s.team) + ' 隊選一位隊員', 'Team ' + teamName(s.team) + ', draft one player']
    case 'teams':
      return ['各隊首位是隊長，請和隊員坐在一起。', 'Captains are listed first. Sit with your team.']
    case 'offer':
      if (s.phase === 'result')
        return ['選卡完成，請在手機確認手牌。', 'Cards dealt. Check your hand on your phone.']
      return s.scoringVersion >= 5
        ? ['隊長選一張卡，猜名畫時用。', 'Captains, pick one card for Art in Focus.']
        : ['答對的隊伍，由隊長選一張能力卡。', 'Captains of qualifying teams, pick one card.']
    case 'paint':
      return [
        '第 ' + (s.leg + 1) + ' 棒，只能畫圖，禁文字與數字。',
        'Artist ' + (s.leg + 1) + ', draw without letters or numbers.',
      ]
    case 'guess':
      return ['末棒猜題', 'Guess the original prompt']
    case 'stake':
      return ['願意投入多少積分？', 'How much will you risk?']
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
    esc(s.ref) +
    (s.source ? bi(s.source) : '') +
    '</div>'
  )
}
const bins = (s, counts) =>
  '<div class="tiles">' +
  (s.pays ?? ports)
    .map(
      (pts, i) =>
        '<div' + (s.counts && counts[i] > s.limits[i] ? ' class="over"' : '') + '><b>' +
        letters[i] +
        '　' +
        pts +
        ' pt</b><strong>' +
        (counts ? counts[i] + ' / ' : '') +
        (s.limits[i] ?? '∞') +
        '</strong>' +
        bi(counts ? ['人數 / 名額', 'Picks / limit'] : ['名額', 'Capacity']) +
        '</div>',
    )
    .join('') +
  '</div>'
const legacyStake = [
  '本局沿用原規則。投入額可能增減 50% 或 100%，機會均等。',
  'Original rules for this game. Gain or lose 50% or 100% of the stake with equal odds.',
]
export function board(s, page = 0) {
  const k = s.kind,
    result = s.phase === 'result',
    q = prompt(s)
  if (s.scene && (k === 'scene' || !result)) return cinema(s)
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
      '</div><div class="wordmark">THE CHOSEN NIGHT</div></div>' +
      art +
      '</div>'
    )
  let body = heading(q)
  if (s.void) body = heading(['本題已取消，能力已退還', 'Question voided. Cards refunded.'])
  else if (rankKinds.includes(k)) {
    body =
      '<div class="places">' +
      s.players
        .slice(page * 10, page * 10 + 10)
        .map(
          (p) =>
            '<div><b>' +
            p.rank +
            '</b><span>' +
            esc(p.name) +
            '</span>' +
            (k === 'rank' && !p.online ? '<small class="offline">待回座 · Offline</small>' : '') +
            '<strong>' +
            (k === 'reveal'
              ? p.base + ' ' + (p.delta >= 0 ? '+' : '') + p.delta + (s.scoringVersion >= 5 ? '' : ' +' + p.bonus) + ' = '
              : '') +
            p.score +
            '</strong></div>',
        )
        .join('') +
      '</div>'
    if (k === 'reveal') body = (s.scoringVersion >= 5
      ? '<p>原分 ＋ 風險增減 / Base + return</p>'
      : '<p>原分 ＋ 風險增減 ＋ 任務 / Base + return + bonus</p>') + body
    if (k === 'end')
      body =
        heading(['今晚的最終排名', 'Final standings']) +
        body +
        '<p class="small">隊伍 / Teams　' +
        s.teams
          .slice()
          .sort((a, b) => b.score - a.score)
          .map((t) => teamName(t.id) + ' ' + t.score)
          .join('　') +
        '</p>'
  } else if (k === 'draft' || k === 'teams')
    body +=
      table(s) +
      (k === 'teams' && s.minority < s.teams.length
        ? '<p>男女混合上限 / Mixed teams possible · ' + s.minority + '</p>'
        : '')
  else if (k === 'cube')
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
        : body) +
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
        ? resultInfo(s) + '<p class="small">' + esc(s.author) + ' · The Met ' + s.art + '</p>'
        : body +
          '<p class="mosaic" id="pts"></p><p>' +
          (s.scoringVersion >= 3
            ? '手機選答案，越早送出分越高 / Answer sooner to score more'
            : '手機鎖分再回答 / Lock first, then answer') +
          '</p>') +
      '</div><div id="art"></div></section>'
  else if (k === 'guess' && result) {
    const chain = s.chains[page]
    body =
      heading([teamName(page) + ' 隊 · ' + chain.word[0], 'Team ' + teamName(page) + ' · ' + chain.word[1]]) +
      '<div class="row">' +
      chain.images.map(() => '<canvas width="500" height="500"></canvas>').join('') +
      '</div><p>' +
      bi(chain.skipped ? ['本輪略過 · 0 分', 'Skipped · 0 pts'] : chain.guess || ['未作答', 'No answer']) +
      '</p>'
  } else if (s.options) {
    body = result
      ? resultInfo(s) + '<p>' + s.distribution.map((n, i) => letters[i] + ' · ' + n).join('　　 ') + '</p>'
      : body +
        '<div class="list">' +
        s.options.map((x, i) => '<div><b>' + letters[i] + '</b><span>' + bi(x) + '</span></div>').join('') +
        '</div>'
  } else if (k === 'stake')
    body +=
      '<p>' +
      bi(
        s.scoringVersion === 1
          ? legacyStake
          : [
              '投入額可能增減 25% 或 50%，各有四分之一機會。',
              'Equal odds of gaining or losing 25% or 50% of your stake.',
            ],
      ) +
      '</p>'
  else if (k === 'paint' && s.phase === 'retry')
    body =
      heading(['以下隊伍缺畫，可重開或略過。', 'Missing drawings. Retry or skip these teams.']) +
      '<p>' +
      s.missing.map(teamName).join(' · ') +
      '</p>'
  const label =
    result && s.unlock && s.scoringVersion >= 3 && !s.void
      ? s.qualified + ' 隊三選一，其餘隨機 / Teams choosing. Others get a random card.'
      : result && s.unlock && !s.void
        ? s.qualified
          ? s.qualified + ' 隊抽卡 / Teams drawing'
          : '無隊抽卡 / No cards earned'
        : s.paused
          ? '暫停 / Paused'
          : s.phase === 'sealed'
            ? '已收題 / Closed'
            : s.phase === 'end'
              ? '完場 / End'
              : result
                ? '結算 / Result'
                : '已收 / Received　' + s.received + ' / ' + s.total
  const names = (ids) => ids.map(teamName).join('、')
  const double = [
    s.doubled?.length ? names(s.doubled) + ' 隊加倍！ / Double!' : '',
    s.arming?.length ? names(s.arming) + ' 隊可宣告加倍 / May double' : '',
  ].filter(Boolean)
  return (
    '<div class="board"><header>' +
    mark +
    '<span>' +
    titles[k].join('　/　') +
    '</span><b>' +
    (s.round || '') +
    (s.unlock ? ' · 抽卡題 / Card' : '') +
    '</b><time class="timer"></time></header>' +
    body +
    '<div class="strip"><span>' +
    label +
    '</span>' +
    (double.length ? '<strong class="double">' + double.join('　') + '</strong>' : '') +
    '<span>在線 / Online ' +
    s.online +
    ' / ' +
    s.present +
    '</span></div></div>'
  )
}
export function stageGraphics(s, ms, page) {
  const result = s.phase === 'result'
  if (s.kind === 'cube') {
    const c = $('#stage canvas')
    if (c) {
      c.style.visibility = !result && s.hide && ms > 15000 ? 'hidden' : 'visible'
      if (result && !c.dataset.reveal) c.dataset.reveal = String(performance.now())
      const split = result ? Math.min(1, (performance.now() - Number(c.dataset.reveal)) / 900) : 0
      cubes(c, s.heights, ms / 1000, split)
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
        picture(c, s.chains[page].images[i], false)
        c.dataset.loaded = '1'
      }
    })
  }
  if (s.kind === 'art' && $('#art')) {
    const tier = result ? 7 : Math.min(7, Math.floor(ms / 2000))
    if ($('#art').dataset.level === String(tier)) return
    const c = pixel(s.art, tier),
      ratio = c.width / c.height
    c.className = 'pixel'
    c.style.width = Math.min(48, 32 * ratio) + 'cqw'
    c.style.height = Math.min(32, 48 / ratio) + 'cqw'
    $('#art').dataset.level = tier
    $('#art').replaceChildren(c)
    if ($('#pts')) $('#pts').textContent = 100 - tier * 10 + ' pts'
  }
}
export function pageCount(s) {
  if (s.chains) return s.chains.length
  if (rankKinds.includes(s.kind)) return Math.ceil(s.players.length / 10)
  return 1
}
export function mobile(s, lang, d) {
  const k = s.kind
  const legacy = (s.scoringVersion ?? 1) === 1
  const latest = s.scoringVersion >= 3
  const miss = s.scoringVersion === 3 ? 10 : 20
  // Rooms opened on v0.4.0 or v0.5.0 keep the smaller penalty.
  const cards = { ...cardText, double: cardText.double.map((x) => x.replace('20', miss)) }
  const signed = (n) => (n < 0 ? '' : '+') + n
  const t = (zh, en) => (lang ? en : zh)
  const local = (pair) => esc(pair[+lang])
  const h = (a) => '<h2>' + local(a) + '</h2>'
  const text = (a) => '<p>' + local(a) + '</p>'
  const line = (a) => '<div class="status">' + local(a) + '</div>'
  const plain = (v, label) => ({ v, label })
  const namesById = (i) => s.players.find((p) => p.id === i)?.name
  const num = () =>
    '<input id="value" type="number" inputmode="numeric" min="0" max="99" required aria-label="Answer" value="' +
    esc(d.number) +
    '">'
  const sendLabel = {
    draft: ['確認選人', 'Draft player'],
    offer: ['拿這張卡', 'Take card'],
    stake: ['確認投入', 'Confirm stake'],
    port: ['確認席位', 'Confirm zone'],
  }[k]
  const submit = '<button class="cta" id="submit" type="submit">' + (sendLabel ? local(sendLabel) : t('確認送出', 'Submit')) + '</button>'
  function choices(items, mode = '') {
    return (
      '<div class="choices-live ' +
      mode +
      '">' +
      items
        .map(
          ({ v, label, off }, i) =>
            '<button type="button" data-i="' +
            i +
            '" class="option" aria-pressed="' +
            d.selection.includes(v) +
            '" ' +
            (off ? 'disabled' : '') +
            '><b>' +
            (letters[i] ?? i + 1) +
            '</b><span>' +
            esc(label) +
            '</span></button>',
        )
        .join('') +
      '</div>'
    )
  }
  const profile = s.mine
  let content =
    '<small>' +
    local(scenes[s.scene]?.title ?? titles[k]) +
    '　·　' +
    (profile.team >= 0 ? esc(teamName(profile.team)) + '　' : '') +
    esc(profile.name) +
    '　' +
    Number(profile.score) +
    ' pt</small>'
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
  if (s.paused) return content + line(['主持人暫停中', 'Paused by host'])
  if (s.waiting && s.phase !== 'result') return content
  if (s.scene) return content + h(['請看大螢幕', 'Watch the big screen'])
  if (s.skipped)
    return content + line(['本隊略過這輪傳畫，得 0 分。', 'Your team skipped this relay and scored 0.']) + doubleAction()
  if (s.void) return content + line(['本題已取消', 'Question voided']) + doubleAction()
  if (rankKinds.includes(k)) {
    const f = s.final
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
        h([
          '第 ' + f.rank + ' 名 · ' + profile.score + ' 分',
          'Rank ' + f.rank + ' · ' + profile.score + ' pts',
        ]) +
        text(['個人 ' + f.personal + '　團隊 ' + f.team, 'Individual ' + f.personal + '　Team ' + f.team]) +
        text([
          '投入 ' + f.amount + ' × ' + f.mult + '，增減 ' + f.delta,
          'Stake ' + f.amount + ' × ' + f.mult + ', change ' + f.delta,
        ]) +
        (s.scoringVersion >= 5 ? '' : text(['秘密任務 +' + f.bonus, 'Secret mission +' + f.bonus]))
    return (
      content +
      '<div class="ranks">' +
      s.players
        .map(
          (p) =>
            '<div><span>' +
            Number(p.rank) +
            '　' +
            esc(p.name) +
            '</span><b>' +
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
      h(['你在 ' + teamName(profile.team) + ' 隊', 'You are on team ' + teamName(profile.team)]) +
      '<p>' +
      t('隊長排第一位', 'Captain listed first') +
      '<br>' +
      names(s, s.teams[profile.team]) +
      '</p>'
    )
  if (s.phase === 'result') {
    if (profile.mission) content += text(profile.mission)
    if (k === 'port' && Number.isInteger(s.value))
      content += text(['最終選擇 · ' + letters[s.value] + ' 區', 'Final choice · Zone ' + letters[s.value]])
    if (s.gain != null) {
      const earned = s.awarded ?? s.gain
      content +=
        s.awarded == null
          ? h(['原始分 ' + signed(earned), 'Raw points ' + signed(earned)])
          : h(['本題實得 ' + signed(earned) + ' 分', 'Points earned ' + signed(earned)])
      if (s.gain !== earned)
        content += text([
          '原始分 ' + s.gain + '，按關卡上下限換算。',
          'Raw score ' + s.gain + ', scaled within the chapter limits.',
        ])
    }
    if (s.options || s.word || k === 'memory' || k === 'cube') {
      content += text([0, 1].map((i) => ['正解　', 'Answer　'][i] + answerText(s)[i]))
      if (Number.isInteger(s.value) && s.options)
        content += text([0, 1].map((i) => ['已選　', 'Your pick　'][i] + s.options[s.value][i]))
    }
    if (s.why) content += text(s.why)
    if (s.source) content += text(s.source)
    if (s.ref) content += '<strong>' + esc(s.ref) + '</strong>'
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
            ? ['沒答對，隨機拿到一張：' + cards[s.gift][0], 'Missed. Your random card: ' + cards[s.gift][1]]
            : ['這題未取得卡片。', 'No card earned this time.'],
      )
    if (profile.cards?.length)
      content += text([0, 1].map((i) => profile.cards.map((key) => cards[key][i]).join(' · ')))
    content += doubleAction()
    return content + line(['等待下一步', 'Waiting for host'])
  }
  if (s.phase !== 'play') return content + line(['已收題，請看大螢幕', 'Closed. Watch the screen.'])
  if (k === 'intro') return content + h(['請看大螢幕', 'Watch the big screen'])
  if (s.done && s.pts)
    return content + line(['已收到，答對可得 ' + s.pts + ' 原始分', 'Received. Worth ' + s.pts + ' raw points if right.'])
  if (s.done) return content + line(['已收到，請等待揭曉', 'Received. Waiting for results.'])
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
  if (s.clues) for (const clue of s.clues) content += text(clue)
  if (s.used)
    content += text(
      s.used === 'double' ? ['本題加倍，沒答對扣 ' + miss + ' 分。', 'Double. Lose ' + miss + ' on a miss.'] : cards[s.used],
    )
  if (s.peek) {
    const picks = s.peek.map((n, i) => letters[i] + ' ' + n).join('　')
    content += text(['他隊已選　' + picks, 'Other teams　' + picks])
  }
  if (s.hint) content += text(s.hint)
  if (s.ref) content += '<strong>' + esc(s.ref) + '</strong>'
  if (k === 'offer' && s.offer?.length && !s.can)
    content += text([0, 1].map((i) => s.offer.map((key) => cards[key][i]).join(' · ')))
  if (!s.can) {
    if (s.options && k !== 'guess') content += h(prompt(s))
    if (s.focus) content += '<img id="focus" class="answerpic" alt="">'
    if (s.options && k !== 'guess')
      content +=
        '<ol type="A">' +
        s.options
          .map(
            (pair, i) =>
              '<li>' + (s.disabled?.includes(i) ? '<del>' + local(pair) + '</del>' : local(pair)) + '</li>',
          )
          .join('') +
        '</ol>'
    return (
      content +
      (s.options && k !== 'guess' ? '' : h(prompt(s))) +
      line(s.rep ? ['由 ' + s.rep + ' 提交', 'Submitting: ' + s.rep] : ['請看大螢幕', 'Watch the screen'])
    )
  }
  if (s.allowed?.length)
    content +=
      '<div class="row">' +
      s.allowed
        .map(
          (key) =>
            '<button type="button" class="ability" data-use="' +
            esc(key) +
            '">' +
            t('使用 ', 'Use ') +
            local(cards[key]) +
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
    content += text(['送出那一刻決定分值，越早越高。', 'The value locks when you submit. Sooner is higher.'])
  } else if (k === 'art' && s.pts) content += '<strong>' + Number(s.pts) + ' pts</strong>'
  if (k === 'paint') {
    if (s.image)
      return (
        content +
        text(['記住畫面，稍後重畫', 'Memorize, then redraw']) +
        '<canvas width="500" height="500"></canvas>'
      )
    return (
      content +
      h(s.prompt || ['憑記憶重畫', 'Redraw from memory']) +
      '<canvas width="500" height="500"></canvas><button type="button" id="undo">' +
      t('復原', 'Undo') +
      '</button>' +
      submit
    )
  }
  if (s.image) content += '<canvas width="500" height="500"></canvas>'
  content += h(prompt(s))
  if (k === 'cube') return content + num() + submit
  let items = [],
    mode = ''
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
  if (k === 'port' && Number.isInteger(s.original))
    content += text(['原選擇 · ' + letters[s.original] + ' 區', 'Your pick · Zone ' + letters[s.original]])
  if (k === 'first' || k === 'port')
    items = (s.pays ?? ports).map((v, i) =>
      plain(
        i,
        v + t(' 分　', ' pt　') +
          (s.initial ? t('已選 ', 'Picks ') + s.initial[i] + ' / ' : t('名額 ', 'Limit ')) +
          (s.limits[i] ?? '∞'),
      ),
    )
  if (k === 'stake') {
    content += text(
      legacy
        ? legacyStake
        : [
            '投入額等機率增減 25% 或 50%。已收到的選擇斷線仍有效，未交為 0%。',
            'Equal odds of gaining or losing 25% or 50%. Received picks survive disconnects. No pick means 0%.',
          ],
    )
    items = s.stakes.map((n) => {
      const amount = Math.round((n * profile.score) / 100)
      return plain(
        n,
        n === 0
          ? t('保留全部積分', 'Keep all points')
          : n +
              '% · ' +
              amount +
              ' pt · ' +
              t('最多', 'up to ') +
              '±' +
              (legacy ? amount : Math.round(amount / 2)),
      )
    })
  }
  if (k === 'draft')
    items = s.free.map((i) => ({
      ...plain(i, namesById(i) + (s.legal.includes(i) ? '' : t(' · 比例限制', ' · Balance limit'))),
      off: !s.legal.includes(i),
    }))
  if (k === 'offer') items = s.offer.map((key) => plain(key, cards[key][+lang]))
  if (s.options) items = s.options.map((a, i) => ({ ...plain(i, a[+lang]), off: s.disabled?.includes(i) }))
  d.items = items
  return content + choices(items, k === 'offer' ? 'offers' : mode) + submit
}
