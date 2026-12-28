import { shuffle } from './game.js'
export const cards = {
  cut: ['排除一項', 'Eliminate one'],
  half: ['二選一', 'Fifty-fifty'],
  clue: ['取得提示', 'Get a clue'],
  retry: ['答錯再試一次', 'Second chance'],
  focus: ['提前清晰一階', 'Sharper image'],
  replay: ['重看前畫 3 秒', 'Replay for 3s'],
  ref: ['查經文出處', 'Scripture reference'],
  redraw: ['下次重新抽卡', 'Redraw next offer'],
}
export const refs = {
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
  'LUK.2.16': '路加福音 2:16 · Luke 2:16',
  'LUK.23.33': '路加福音 23:33 · Luke 23:33',
  'DAN.6.22': '但以理書 6:22 · Daniel 6:22',
  'JHN.2.9': '約翰福音 2:9 · John 2:9',
  'JON.1.17': '約拿書 1:17 · Jonah 1:17',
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
      '見法老時，誰年紀較大？|Who was older when they spoke to Pharaoh?',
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
      '耶利哥城牆倒塌的故事記在哪一約？|Which Testament tells the story of Jericho’s walls falling?',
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
      '彼得的網裡有幾條大魚？|How many large fish were in Peter’s net?',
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
      '爬樹|Climbed a tree/上船|Boarded a boat/登上屋頂|Climbed a roof/點燈|Lit a lamp',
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
      '找出左右翻轉後的旗語。▲ ○ ◇ □|Mirror the flags from left to right. ▲ ○ ◇ □',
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
      '吃剩的餅裝滿幾個籃子？|How many baskets did the leftover bread fill?',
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
  ],
  [
    436966,
    'Andrea Mantegna',
    'LUK.2.16',
    '牧羊人來訪|The Adoration of the Shepherds',
    '牧羊人找到臥在馬槽裡的嬰孩。|The shepherds found the baby in a manger.',
    '留意地上的嬰孩。|Look for a baby.',
  ],
  [
    437007,
    'Fra Angelico',
    'LUK.23.33',
    '耶穌被釘十字架|The Crucifixion',
    '耶穌和兩名犯人被釘十字架。|Jesus was crucified with two criminals.',
    '注意垂直的木架。|Look for upright beams.',
  ],
  [
    437821,
    'Jacopo Tintoretto',
    'JHN.6.9',
    '五餅二魚|The Miracle of the Loaves and Fishes',
    '故事中孩子帶來餅和魚。|A child brought loaves and fish.',
    '一大群人等著吃飯。|A crowd needs food.',
  ],
]
export function paintings() {
  return shuffle(art).map(([id, author, ref, title, why, hint]) => ({
    ...item(
      ref,
      '這幅畫描繪哪個故事？|Which story is depicted?',
      [title, ...art.map((a) => a[3]).filter((t) => t !== title)].map(pair),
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
    '海邊野餐|Beach picnic',
    '狗追公車|Dog chasing a bus',
  ],
].map((a) => a.map(pair))
