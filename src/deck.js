import { hans } from './hans.js'
import { shuffle } from './game.js'
export const cards = {
  half: ['二選一 · 刪掉兩個錯項', 'Fifty-fifty · Remove two'],
  clue: ['取得提示', 'Get a clue'],
  retry: ['先發動，答錯再試一次', 'Activate first, retry on a miss'],
  focus: ['名畫前 14 秒看清一階', 'Focus · Sharper image before 14s'],
  replay: ['傳畫中棒多看 3 秒', 'Middle artists get 3s more'],
  double: ['下一題加倍 · 沒答對扣 20 分', 'Double the next question · Lose 20 on a miss'],
  peek: ['偷看他隊目前的選擇', 'Peek at the other teams’ picks'],
  insure: ['保險 · 答錯仍得一半', 'Insurance · Half points on a wrong answer'],
  // 以下三張只供舊版房間還原後使用，新局不再抽到。
  cut: ['刪掉一個錯項', 'Remove one wrong option'],
  ref: ['查經文出處', 'Scripture reference'],
  redraw: ['下次抽卡可重抽一次', 'Reroll the next offer once'],
}
// Phones show only the name and a few words. The projector explains each card before anyone picks.
export const shortCards = {
  half: ['二選一', 'Fifty-fifty', '刪掉兩個錯的', 'Removes two wrong'],
  retry: ['再試一次', 'Second try', '答錯可重選', 'Miss once, pick again'],
  clue: ['提示', 'Clue', '給你一句線索', 'One extra clue'],
  focus: ['看清一階', 'Focus', '圖更清楚', 'Sharper picture'],
  replay: ['多看 3 秒', 'Replay', '傳畫中棒用', 'For middle artists'],
  double: ['加倍', 'Double', '答錯扣 20 分', 'Lose 20 on a miss'],
  peek: ['偷看', 'Peek', '看他隊選什麼', 'See other teams’ picks'],
  insure: ['保險', 'Insurance', '答錯仍得一半', 'Half points on a miss'],
  cut: ['刪一個', 'Cut one', '刪掉一個錯的', 'Removes one wrong'],
  ref: ['出處', 'Reference', '看經文出處', 'Shows the verse'],
  redraw: ['重抽', 'Reroll', '下次抽卡用', 'For the next offer'],
}
export const refs = {
  ...Object.fromEntries(hans.map((row) => [row.ref, row.citation])),
  'EXO.7.7': '出埃及記 7:7 · Exodus 7:7',
  'GEN.25.26': '創世記 25:26 · Genesis 25:26',
  'JHN.21.11': '約翰福音 21:11 · John 21:11',
  'JOS.6.20': '約書亞記 6:20 · Joshua 6:20',
  'LUK.19.4': '路加福音 19:4 · Luke 19:4',
  'ACT.16.25': '使徒行傳 16:25 · Acts 16:25',
  'GEN.8.11': '創世記 8:11 · Genesis 8:11',
  'JHN.6.13': '約翰福音 6:13 · John 6:13',
  'JHN.6.9': '約翰福音 6:9 · John 6:9',
  'LUK.22.61': '路加福音 22:61 · Luke 22:61',
  'LUK.2.16': '路加福音 2:15–16 · Luke 2:15–16',
  'LUK.23.33': '路加福音 23:33 · Luke 23:33',
  'DAN.6.22': '但以理書 6:22 · Daniel 6:22',
  'JHN.2.9': '約翰福音 2:9 · John 2:9',
  'JON.1.17': '約拿書 1:17 · Jonah 1:17',
}
// Some Hans questions share a key verse with a single-verse question.
// Use only the matching built-in citation, never a range supplied by a peer.
export function scriptureLinks(verse, citation) {
  if (typeof verse !== 'string' || !Object.hasOwn(refs, verse) || verse === 'NIV-TOC') return []
  const [book, chapter] = verse.split('.')
  const row = hans.find((q) => q.ref === verse && q.citation === citation)
  // YouVersion needs one link per chapter or non-contiguous passage.
  const splitChapters = { 'GEN.1.31': '1:31、2:1–2', 'EXO.19.20': '19:20–25、20:1–17' }
  const ranges = splitChapters[verse] ?? (row?.citation ?? refs[verse]).split(' ')[1]
  return ranges.split('、').map((range) => {
    const label = range.includes(':') ? range : chapter + ':' + range
    return { ref: book + '.' + label.replace(':', '.').replace('–', '-'), label }
  })
}
const pair = (s) => s.split('|')
const nums = (...a) => a.map((n) => [String(n), String(n)])
// 第一個為正解，開局時主持端洗牌一次。
function item(ref, q, choices, why, hint) {
  const opts = typeof choices === 'string' ? choices.split('/').map(pair) : choices
  const options = shuffle(opts)
  return {
    q: pair(q),
    options,
    key: options.indexOf(opts[0]),
    why: pair(why),
    ref,
    hint: hint ? pair(hint) : undefined,
  }
}
export function privatePack(data) {
  const valid = (x) =>
    Array.isArray(x) &&
    x.length === 2 &&
    x.every((t) => typeof t === 'string' && !!t.trim() && t.length <= 90)
  if (!Array.isArray(data) || !data.length || data.length > 5) throw Error('需 1–5 題')
  return data.map(({ question, choices, explanation, source }, i) => {
    if (
      !valid(question) ||
      !valid(explanation) ||
      !valid(source) ||
      !Array.isArray(choices) ||
      choices.length < 2 ||
      choices.length > 4 ||
      !choices.every(valid) ||
      [0, 1].some((k) => new Set(choices.map((x) => x[k].trim())).size !== choices.length)
    )
      throw Error('第 ' + (i + 1) + ' 題格式錯誤')
    const options = shuffle(choices)
    return { q: question, options, key: options.indexOf(choices[0]), why: explanation, source }
  })
}
export function sides() {
  return [
    item(
      'EXO.7.7',
      '根據出埃及記 7:7，見法老時誰年紀較大？|In Exodus 7:7, who was older when they spoke to Pharaoh?',
      '亞倫|Aaron/摩西|Moses/本節沒交代|Not stated',
      '亞倫 83 歲，摩西 80 歲。|Aaron was 83 and Moses was 80.',
    ),
    item(
      'GEN.25.26',
      '這對雙胞胎誰先出生？|Which twin was born first?',
      '以掃|Esau/雅各|Jacob',
      '雅各出生時抓著以掃的腳跟。|Jacob came out holding Esau’s heel.',
    ),
    item(
      'JHN.21.11',
      '約翰福音 21:11 說網是什麼顏色？|What color was the net according to John 21:11?',
      '本節沒交代|Not stated/褐色|Brown/白色|White',
      '經文只說網沒有破，沒提顏色。|The verse says the net held, but gives no color.',
    ),
    item(
      'JOS.6.20',
      '記載耶利哥城牆倒塌的《約書亞記》屬於哪一約？|The book of Joshua describes the fall of Jericho. Which Testament is it in?',
      '舊約|Old Testament/新約|New Testament',
      '故事收在舊約的約書亞記。|The story is in Joshua in the Old Testament.',
    ),
    item(
      'JHN.2.9',
      '水變成酒時，誰知道酒的來源？|Who knew the source of the water turned to wine?',
      '舀水的人|The servants/宴席總管|The banquet master',
      '宴席總管不知道，舀水的人卻知道。|The servants who drew the water knew. The master did not.',
    ),
  ]
}
export function scripture() {
  return [
    {
      ...item(
        'ACT.16.25',
        '交換手機上的線索，找出同行的人。|Share your clues. Who was the companion?',
        '西拉|Silas/彼得|Peter/雅各|James/約翰|John',
        '保羅和西拉禱告唱詩，囚犯在聽。|Paul and Silas sang as the prisoners listened.',
      ),
      clues: [
        '時間是半夜。|It was midnight.',
        '其他囚犯正在聽。|Other prisoners were listening.',
        '他和保羅在一起。|He was with Paul.',
        '兩個人一起禱告。|The two prayed together.',
        '他們還唱詩讚美上帝。|They also sang hymns to God.',
        '地點是監牢。|They were in prison.',
      ].map(pair),
    },
    item(
      'JHN.21.11',
      '彼得拉上岸的網裡有幾條大魚？|How many large fish were in Peter’s net?',
      nums(153, 144, 120, 160),
      '網裡有 153 條大魚，網卻沒有破。|The net held 153 large fish without tearing.',
    ),
    item(
      'JON.1.17',
      '補齊故事。大魚吞下約拿，他在魚腹中度過＿＿。|Fill the gap. The fish swallowed Jonah. He was inside for ___.',
      '三天三夜|Three days and nights/一晚|One night/七天|Seven days/四十天|Forty days',
      '大魚吞下約拿，他在裡面過了三天三夜。|Jonah spent three days and three nights inside the fish.',
    ),
    item(
      'DAN.6.22',
      '但以理說，誰封住獅子的口？|Who did Daniel say shut the lions’ mouths?',
      '上帝的使者|God’s angel/國王|The king/守衛|The guards/但以理|Daniel',
      '上帝差來使者，獅子沒有傷害但以理。|God sent an angel and the lions did not harm Daniel.',
    ),
  ]
}
export function mixed() {
  return [
    item(
      null,
      '模擬義賣，三盒各 85 點與五杯各 34 點，合計多少點？|Campus fair. Three boxes at 85 points and five drinks at 34. Total?',
      nums(425, 395, 455, 510),
      '255 加 170 是 425。|255 plus 170 is 425.',
      '先算每組小計。|Multiply before adding.',
    ),
    item(
      'LUK.19.4',
      '撒該為了看耶穌，做了什麼？|What did Zacchaeus do to see Jesus?',
      '爬樹|Climbed a tree/爬梯子|Climbed a ladder/登上屋頂|Climbed a roof/點燈|Lit a lamp',
      '他跑到前面爬上桑樹。|He ran ahead and climbed a sycamore-fig tree.',
      '找一個高處，長著葉子。|Think of a high place with leaves.',
    ),
    item(
      null,
      '超越第二名，現在排第幾？|You pass the runner in second place. Your rank?',
      nums(2, 1, 3, 4),
      '你取代了原本的第二名。|You take the place of the runner you passed.',
      '你還沒有超越第一名。|The leader is still ahead.',
    ),
    item(
      null,
      '找出左右翻轉後的符號。▲ ○ ◇ □|Mirror the symbols from left to right. ▲ ○ ◇ □',
      '□ ◇ ○ ▲|□ ◇ ○ ▲/□ ○ ◇ ▲|□ ○ ◇ ▲/▲ ◇ ○ □|▲ ◇ ○ □/○ ▲ □ ◇|○ ▲ □ ◇',
      '從右到左讀，方形開頭，接著是菱形。|Read from right to left, starting with the square and diamond.',
      '先看最右邊。|Start at the far right.',
    ),
    item(
      'GEN.8.11',
      '哪種鳥帶回橄欖葉？|Which bird brought back an olive leaf?',
      '鴿子|Dove/烏鴉|Raven/麻雀|Sparrow/老鷹|Eagle',
      '鴿子在傍晚帶著葉子回來。|The dove returned in the evening carrying the leaf.',
      '常被用作和平的象徵。|A symbol of peace.',
    ),
    item(
      null,
      '把一張紙對折三次，展開前有幾層？|Fold a sheet in half three times. How many layers?',
      nums(8, 6, 4, 12),
      '層數從 1 變成 2、4、8。|Each fold doubles the layers: 2, 4, 8.',
      '每次層數加倍。|Double the layers each time.',
    ),
    item(
      'JHN.6.13',
      '耶穌餵飽五千人後，剩下的餅裝滿了幾籃？|After Jesus fed the 5,000, how many baskets did the leftover bread fill?',
      nums(12, 5, 7, 10),
      '門徒把剩下的碎餅裝滿十二籃。|They filled twelve baskets with fragments.',
      '一年有幾個月？|How many months in a year?',
    ),
    item(
      null,
      '時鐘 3 點整，長短針夾的較小角是幾度？|At 3 o’clock, what is the smaller angle in degrees?',
      nums(90, 30, 60, 120),
      '兩針相差四分之一圈。|The hands are a quarter turn apart.',
      '想像正方形的一個角。|Think of a corner of a square.',
    ),
    item(
      null,
      '校慶彩排，樂團在舞團後、戲劇前，合唱壓軸。誰第二？|Band follows dance and precedes drama. Choir closes. Who goes second?',
      '樂團|Band/舞團|Dance/戲劇|Drama/合唱|Choir',
      '順序是舞團、樂團、戲劇、合唱。|Dance, band, drama, then choir.',
      '先排除最後一組。|Set the last act aside.',
    ),
    item(
      'JHN.6.9',
      '孩子帶來五個餅，還有幾條魚？|The child had five loaves and how many fish?',
      nums(2, 1, 3, 5),
      '經文提到五個大麥餅、兩條魚。|The child had five barley loaves and two fish.',
      '是一雙的數量。|Count a pair.',
    ),
  ]
}
export const art = [
  [
    437986,
    'Caravaggio',
    'LUK.22.61',
    '彼得不認主|The Denial of Saint Peter',
    '主回頭看彼得，他想起自己會三次不認主。|Peter recalled the prediction of three denials.',
    '看火光旁的手勢。|Look at the accusing hands.',
    '耶穌被捕|The arrest of Jesus/耶穌受審|Jesus on trial/彼得蒙召|The calling of Peter',
  ],
  [
    436966,
    'Andrea Mantegna',
    'LUK.2.16',
    '牧羊人來訪|The Adoration of the Shepherds',
    '牧羊人找到臥在馬槽裡的嬰孩。|The shepherds found the baby in a manger.',
    '留意地上的嬰孩。|Look for a baby.',
    '博士來訪|The Magi visit/耶穌在聖殿奉獻|Jesus presented at the temple/逃往埃及|The flight to Egypt',
  ],
  [
    437007,
    'Fra Angelico',
    'LUK.23.33',
    '耶穌被釘十字架|The Crucifixion',
    '耶穌和兩名犯人被釘十字架。|Jesus was crucified with two criminals.',
    '注意垂直的木架。|Look for upright beams.',
    '耶穌背十字架|Jesus carries the cross/耶穌被安葬|The burial of Jesus/耶穌復活|The resurrection',
  ],
  [
    437821,
    'Jacopo Tintoretto',
    'JHN.6.9',
    '五餅二魚|The Miracle of the Loaves and Fishes',
    '故事中孩子帶來餅和魚。|A child brought loaves and fish.',
    '一大群人等著吃飯。|A crowd needs food.',
    '最後的晚餐|The Last Supper/迦拿婚宴|The wedding at Cana/山上寶訓|The Sermon on the Mount',
  ],
]
export function paintings() {
  return shuffle(art).map(([id, author, ref, title, why, hint, alternatives]) => ({
    ...item(
      ref,
      '這幅畫描繪哪個故事？|Which story is depicted?',
      [title, ...alternatives.split('/')].map(pair),
      why,
      hint,
    ),
    id,
    author,
  }))
}
export const words = [
  [
    '方舟|The ark',
    '大衛與巨人|David and the giant',
    '約拿與大魚|Jonah and the fish',
    '摩西分海|Moses parts the sea',
    '獅子坑|The lions’ den',
    '五餅二魚|Five loaves and two fish',
  ],
  [
    '騎車上學|Cycling to school',
    '雨中打球|Playing ball in the rain',
    '上課打瞌睡|Sleeping in class',
    '披薩外送|Pizza delivery',
    '公園野餐|Park picnic',
    '狗追公車|Dog chasing a bus',
  ],
].map((a) => a.map(pair))

export function alternates() {
  return [
    item(
      null,
      '桌上有紅、藍、白杯各兩個。閉眼至少拿幾個，一定有同色？|Two cups each of red, blue and white. How many draws guarantee a pair?',
      nums(4, 2, 3, 5),
      '前三個可能不同色，第四個一定重複。|Three different colors can appear first. The fourth must match.',
      '先想最不走運的抽法。|Start with the worst possible draw.',
    ),
    item(
      null,
      '四人互相握手，每兩人握一次。共幾次？|Four people shake hands once per pair. How many handshakes?',
      nums(6, 4, 8, 12),
      '第一人握三次，接著只剩兩次和一次。|There are three new pairs, then two, then one.',
      '甲乙和乙甲是同一對。|A with B is the same pair as B with A.',
    ),
    item(
      null,
      '面向北，右轉、再右轉、最後左轉。面向哪裡？|Face north. Turn right, right, then left. Which way do you face?',
      '東|East/西|West/南|South/北|North',
      '最後兩次轉向抵消，只剩一次右轉。|The last two turns cancel, leaving one right turn.',
      '每次轉四分之一圈。|Each turn is a quarter turn.',
    ),
    item(
      null,
      '符號依序重複 ○ △ □ △。第 11 個是什麼？|Symbols repeat ○ △ □ △. What is symbol 11?',
      '□|□/△|△/○|○/◇|◇',
      '前八個符號排完兩輪，第十一個是下一輪的第三個。|Two cycles take eight symbols. The eleventh is third in the next cycle.',
      '每四個符號一輪。|Each cycle has four symbols.',
    ),
    item(
      null,
      '今天是星期六。再過 10 天是星期幾？|Today is Saturday. What day will it be in ten days?',
      '星期二|Tuesday/星期一|Monday/星期三|Wednesday/星期四|Thursday',
      '過七天仍是週六，再往後數三天。|After a week it is Saturday again. Count three more days.',
      '先扣掉一整週。|Take away a full week first.',
    ),
    item(
      null,
      '四人站一排。甲在乙左邊，丙最左，丁最右。誰在右數第二？|A is left of B. C is first and D is last from the left. Who is second from the right?',
      '乙|B/甲|A/丙|C/丁|D',
      '由左至右是丙、甲、乙、丁。|From the left the order is C, A, B, D.',
      '先把兩端的位置填好。|Fill in the ends first.',
    ),
  ]
}

// The host draws once. A reconnect always uses the saved plan, including option order.
export function drawHans(row) {
  const options = shuffle(row.options)
  return { ...row, options, key: options.indexOf(row.options[0]) }
}

export function roundDeck(extra, extended = false, binary = false) {
  const [age, twins, silent, testament, wedding] = sides()
  const [prison, ...old] = scripture()
  const mixedPool = mixed()
  const [tree, dove, baskets, fish] = mixedPool.filter((q) => q.ref)
  const classic = shuffle([...old, fish])[0]
  // The relay can reveal the number of fish. Ask that only before it.
  const returning = shuffle(classic === fish ? [tree, dove] : [tree, dove, baskets])[0]
  const excluded = new Set()
  if (classic.ref === 'DAN.6.22') excluded.add(4)
  if (returning === tree) excluded.add(3)
  if (returning === dove) {
    excluded.add(8)
    excluded.add(17) // The ark hint names the bird.
  }
  if (returning === baskets || classic === fish) excluded.add(1)
  const comparisons = shuffle(
    classic.ref === 'JHN.21.11' ? [age, testament, wedding] : [age, twins, testament, wedding],
  ).slice(0, 2)
  if (comparisons.includes(wedding)) excluded.add(9)
  if (comparisons.includes(testament)) excluded.add(23)
  if (comparisons.includes(twins) || classic.ref === 'JHN.21.11') excluded.add(41)
  // Different clues on different phones. Two stories rotate through this slot.
  const usePrison = Math.random() < 0.5
  excluded.add(usePrison ? 7 : 46)
  // The full team set includes both clue stories. Keep their answers out of the solo round.
  if (extended) for (const id of [1, 3, 4, 6, 7, 8, 17, 23, 28, 40, 46, 48, 53]) excluded.add(id)
  const brook = {
    ...drawHans(hans.find((row) => row.id === 46)),
    q: ['交換線索，哪種鳥送來食物？', 'Share your clues. Which birds delivered food?'],
    clues: [
      '他照上帝的吩咐出發。|He set out as God told him.',
      '他住在溪旁。|He lived by a brook.',
      '早晚各有一次。|It happened morning and evening.',
      '地點在約旦河以東。|The place was east of the Jordan.',
      '食物是餅和肉。|The food was bread and meat.',
      '這人是以利亞。|The man was Elijah.',
    ].map(pair),
  }
  const pool = shuffle(hans.filter((row) => !excluded.has(row.id)))
  const warmup = new Set([
    1, 2, 3, 4, 5, 6, 8, 9, 11, 13, 14, 15, 16, 17, 18, 20, 24, 27, 28, 29, 30, 32, 34, 35, 36, 40, 48, 51,
    52, 53, 54, 59,
  ])
  function take(easy, late = false, needRef = false) {
    const i = pool.findIndex(
      (row) =>
        warmup.has(row.id) === easy &&
        (!late || ![6, 28, 35, 52, 53].includes(row.id)) &&
        (!needRef || !row.hideReference),
    )
    if (i < 0) throw Error('可用題目不足')
    const selected = pool.splice(i, 1)[0]
    // One answer should not serve as a hint for the next item.
    const related = [
      [12, 35],
      [39, 59],
      [8, 17, 40],
      [13, 14, 15],
      [28, 53],
      [19, 41],
      [23, 43],
    ]
    const group = related.find((ids) => ids.includes(selected.id))
    if (group) {
      for (let j = pool.length - 1; j >= 0; j--) if (group.includes(pool[j].id)) pool.splice(j, 1)
    }
    return drawHans(selected)
  }
  // Do not place two questions from John 21 in a single game.
  const verse =
    classic.ref === 'JHN.21.11'
      ? item(
          'GEN.25.26',
          '創世記 25:26 提到雅各抓住哪裡？|What did Jacob grasp in Genesis 25:26?',
          '腳跟|A heel/手掌|A hand/本節沒交代|Not stated',
          '雅各出生時抓住以掃的腳跟。|Jacob held Esau’s heel at birth.',
        )
      : silent
  const side = shuffle([verse, ...comparisons, take(true), take(true)])
  if (extended) {
    const more = [take(true), take(false), take(true), take(false), take(true)]
    if (binary) {
      const questions = [...side.slice(extra.length), ...more].map(row => {
        const answer = row.options[row.key]
        const wrong = row.options.filter((_, i) => i !== row.key)
        const options = shuffle([answer, wrong[0]])
        return { ...row, options, key: options.indexOf(answer) }
      })
      return { side: shuffle([...questions, ...extra]) }
    }
    more.push(take(false), take(false))
    return { side: shuffle([...side.slice(extra.length), ...extra, ...more]) }
  }
  const bible = [usePrison ? prison : brook, classic, take(false), take(true)]
  const other = alternates()
  const general = shuffle(mixedPool.filter((q) => !q.ref).map((q, i) => (Math.random() < 0.5 ? q : other[i])))
  const mix = [
    general[0],
    take(false, true),
    general[1],
    general[2],
    take(true, true),
    general[3],
    take(false, true, true),
    general[4],
    general[5],
    returning,
  ]
  return { side: shuffle([...side.slice(extra.length), ...extra]), bible, mix }
}
