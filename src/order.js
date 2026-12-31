// Each set is authored from low to high. Only the shuffled labels travel before reveal.
export const orderRules = [
  ['order'], ['黃金估價師', 'Golden Appraiser'],
  ['看好方向，從第一名開始依序點四張牌。再點一次可以取消，排好才送出。', 'Check the direction. Tap four cards in order. Tap again to undo, then submit.'],
  ['和旁邊的人商量也可以。破冰不計分，時間到一起看答案。', 'Compare guesses with a neighbour. No points. The answer appears when time runs out.'],
]

export const orderSets = [
  {
    theme:'join', title:['把四位玩家按入房時間排序','Sort the four players by join time'],
    basis:['範例名單 · 第一次加入遊戲的順序','Sample names · First time joining the game'],
    direction:['最早 → 最晚','Earliest → latest'],
    cards:[
      ['小禾','Holly','夜貓隊長','Night owl','第 1 位','1st'],
      ['阿澄','Cheng','球場常客','Hooper','第 2 位','2nd'],
      ['子晴','Sunny','甜點達人','Baker','第 3 位','3rd'],
      ['以樂','Joy','吉他好手','Guitarist','第 4 位','4th'],
    ],
    fact:['只比這四人第一次加入的先後，重新連線不改變順序。','Only the first join counts for these four. Reconnecting changes nothing.'],
  },
  {
    theme:'ticket', title:['把四場演唱會按票價排序','Sort the four concerts by ticket price'],
    basis:['台北大巨蛋 B1 看台 113 區 · 全票票面價','Taipei Dome · B1, section 113 · Face value'],
    direction:['便宜 → 貴','Low → high'],
    cards:[
      ['五月天','Mayday','2025/06/27 18:30','2025/06/27 18:30','NT$4,225'],
      ['張惠妹','aMEI','2024/12/21 19:30','2024/12/21 19:30','NT$4,880'],
      ['周杰倫','Jay Chou','2024/12/05 19:30','2024/12/05 19:30','NT$5,880'],
      ['蔡依林','Jolin Tsai','2025/12/30 19:30','2025/12/30 19:30','NT$6,990'],
    ],
    fact:['同一區看台，最高和最低票價差了 2,765 元！','Same section, NT$2,765 apart!'],
  },
  {
    theme:'gear', title:['把四款產品按起價排序','Sort the four devices by launch price'],
    basis:['Apple 於 2024 年公布的台灣起價','Taiwan launch prices announced in 2024'],
    direction:['便宜 → 貴','Low → high'],
    cards:[
      ['AirPods 4','AirPods 4','標準版','Standard','NT$4,490'],
      ['Apple Watch','Apple Watch','Series 10','Series 10','NT$13,500'],
      ['iPad mini','iPad mini','A17 Pro・Wi-Fi','A17 Pro · Wi-Fi','NT$16,900'],
      ['AirPods Max','AirPods Max','USB-C 版','USB-C','NT$17,990'],
    ],
    fact:['耳罩式耳機比 iPad mini 貴了 1,090 元。','The headphones cost NT$1,090 more than the iPad mini.'],
  },
  {
    theme:'burger', title:['把四個漢堡按熱量排序','Sort the four burgers by calories'],
    basis:['台灣摩斯漢堡 · 單點一份，不含配餐','MOS Taiwan · One burger without sides'],
    direction:['低 → 高','Low → high'],
    cards:[
      ['蜜汁烤雞堡','BBQ Chicken','烤雞腿肉','Chicken','383.4 大卡','383.4 kcal'],
      ['海洋珍珠堡','Seafood Rice','海鮮米堡','Seafood','403.5 大卡','403.5 kcal'],
      ['摩斯漢堡','MOS Burger','原味牛','Original beef','433.9 大卡','433.9 kcal'],
      ['摩斯鱈魚堡','Fish Burger','鱈魚排','Fish fillet','508 大卡','508 kcal'],
    ],
    fact:['一份鱈魚堡比蜜汁烤雞堡多了 124.6 大卡。','The fish burger has 124.6 kcal more than the chicken burger.'],
  },
  {
    theme:'books', title:['把四卷書按目錄順序排列','Put these books back in order'],
    basis:['依《和合本》舊約目錄排列','Old Testament contents in the CUV'],
    direction:['前面 → 後面','First → last'],
    cards:[
      ['約書亞記','Joshua','Joshua','約書亞記','第 6 卷','Book 6'],
      ['士師記','Judges','Judges','士師記','第 7 卷','Book 7'],
      ['路得記','Ruth','Ruth','路得記','第 8 卷','Book 8'],
      ['撒母耳記上','1 Samuel','1 Samuel','撒母耳記上','第 9 卷','Book 9'],
    ],
    fact:['這四卷剛好相連，路得記就藏在士師記與撒母耳記上中間。','All four are neighbours. Ruth sits between Judges and 1 Samuel.'],
  },
  {
    theme:'counts', title:['把四張牌按經文中的數量排序','Sort all four cards by quantity'],
    basis:['比較四段經文提到的數量','Compare the counts in these four verses'],
    direction:['少 → 多','Fewest → most'],
    cards:[
      ['大衛的石頭','David’s stones','撒上 17:40','1 Sam 17:40','5 顆','5 stones'],
      ['迦拿的石缸','Stone jars','約 2:6','John 2:6','6 口','6 jars'],
      ['剩下的碎餅','Leftover bread','約 6:13','John 6:13','12 籃','12 baskets'],
      ['基甸的勇士','Gideon’s men','士 7:7','Judges 7:7','300 人','300 men'],
    ],
    fact:['基甸帶領的三百人，都是用手捧水舔的人。','Gideon’s 300 men lapped water from their hands.'],
  },
]

export function openingOrder(players, shuffle) {
  const sample = orderSets[0]
  // The lobby appends a player only on first join. Reconnects reuse the same entry.
  const online = players.filter(p => p.online && !p.left)
  if (online.length < 4) return sample
  const selected = new Set(shuffle(online.slice()).slice(0,4))
  return {
    ...sample, basis:['開局名單 · 第一次加入遊戲的順序','Opening roster · First time joining the game'],
    cards:online.filter(p => selected.has(p)).map((p,i) =>
      [p.name,p.name,'房間成員','Player',...sample.cards[i].slice(4)]),
  }
}

export function orderRound(set, shuffle) {
  const ids = shuffle([0,1,2,3])
  if (ids.every((id,i) => id === i)) ids.push(ids.shift())
  const { cards, fact, ...prompt } = set
  return {
    voiced: true,
    puzzle: { ...prompt, cards: ids.map(id => cards[id].slice(0,4)) },
    key: cards.map((_,i) => ids.indexOf(i)),
    values: cards.map(c => [c[4], c[5] ?? c[4]]),
    fact,
  }
}

export function orderState(g, id) {
  if (g.explain) return {}
  const { puzzle, key, values, fact } = g.r
  const state = { puzzle }
  if (id !== null && g.answers.has(id)) state.pick = g.answers.get(id)
  if (g.phase === 'result') {
    state.solution = { key, values, fact }
    state.perfect = [...g.answers.values()].filter(list => key.every((v,i) => list[i] === v)).length
  }
  return state
}

// Seconds from the cut to the answer. The label, value and chime share one cue.
const beats = {
  join: [.8, 1.45, 2.1, 2.75],
  ticket: [.8, 1.4, 2.18, 2.95],
  gear: [.85, 2.1, 3.05, 4.35],
  burger: [.8, 1.9, 3.2, 5.15],
  books: [.8, 1.95, 2.85, 3.85],
  counts: [.8, 1.9, 3, 4.45],
}
export const orderBeats = theme => beats[theme] ?? beats.join

// Only these fixed lines are recorded. Never interpolate names from the room.
export const orderVoice = {
  explain: '歡迎來到黃金估價師！看清楚方向，把四張牌從便宜排到貴。十元、二十元、五十元、一百元。排好後，按送出！',
  join: ['第一題，請把這四位玩家，按照第一次加入遊戲房間的時間，從早排到晚。', '看牌上的順序，從第一位到第四位。就算斷線再回來，也算第一次加入的時間。'],
  ticket: ['第二題，台北大巨蛋，同一區看台。請把這四場演唱會的票價，從便宜排到貴。', '五月天、張惠妹、周杰倫、蔡依林。最貴和最便宜，差了兩千七百六十五元！'],
  gear: ['第三題，看這四款蘋果產品在台灣發表時的起價，從便宜排到貴。', '先是無線耳機，再來是手錶、迷你平板，最後是耳罩式耳機！'],
  burger: ['第四題，摩斯漢堡，單點一份，不加配餐。把這四張牌，按照熱量從低排到高。', '蜜汁烤雞堡、海洋珍珠堡、原味牛肉摩斯漢堡，最後是摩斯鱈魚堡！'],
  books: ['第五題，照舊約聖經的目錄，把這四卷書從前排到後。', '約書亞記、士師記、路得記、撒母耳記上。這四卷剛好連在一起！'],
  counts: ['最後一題，請比較四段經文裡提到的數量。依照數量，從少排到多。', '五顆石頭、六口石缸、十二籃碎餅，最後是基甸的三百名勇士！'],
}
