// Each set is authored from low to high. Only the shuffled labels travel before reveal.
export const orderRules = [
  ['order'], ['誰排第一？', 'Line them up!'],
  ['看好方向，從第一名開始依序點四張牌。再點一次可以取消，排好才送出。', 'Check the direction. Tap four cards in order. Tap again to undo, then submit.'],
  ['和旁邊的人商量也可以。破冰不計分，時間到一起看答案。', 'Compare guesses with a neighbour. No points. The answer appears when time runs out.'],
]

export const orderSets = [
  {
    theme:'ticket', title:['哪場演唱會最傷荷包？','Which concert cost the most?'],
    basis:['2024 台北場最高票面價','Top face value in Taipei, 2024'],
    direction:['便宜 → 貴','Low → high'],
    cards:[
      ['王心凌','Cyndi Wang','台北小巨蛋','Taipei Arena','NT$4,880'],
      ['張惠妹','aMEI','台北大巨蛋','Taipei Dome','NT$5,880'],
      ['周杰倫','Jay Chou','台北大巨蛋','Taipei Dome','NT$6,880'],
      ['(G)I-DLE','(G)I-DLE','台北小巨蛋','Taipei Arena','NT$6,980'],
    ],
    fact:['只差 100 元！最高票價在小巨蛋。','Just NT$100 apart! The top ticket was at Taipei Arena.'],
  },
  {
    theme:'gear', title:['一副耳機比平板還貴？','Headphones pricier than a tablet?'],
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
    theme:'clock', title:['誰先到教會搶到前排？','Who gets the front row?'],
    basis:['同一天早上，出門時間加上路程','Same morning. Add travel time to departure.'],
    direction:['早到 → 晚到','First → last'],
    cards:[
      ['小安','Ann','09:10 ＋ 8 分','09:10 + 8 min','09:18'],
      ['阿樂','Leo','08:55 ＋ 25 分','08:55 + 25 min','09:20'],
      ['小米','Mia','09:17 ＋ 5 分','09:17 + 5 min','09:22'],
      ['大勇','Ben','09:00 ＋ 24 分','09:00 + 24 min','09:24'],
    ],
    fact:['最早出門的阿樂，反而晚了小安兩分鐘。','Leo left first, but Ann beat him by two minutes.'],
  },
  {
    theme:'family', title:['這一家子誰最年長？','Who was born first?'],
    basis:['《創世記》記載的出生順序','Birth order in Genesis'],
    direction:['先出生 → 後出生','Oldest → youngest'],
    cards:[
      ['以撒','Isaac','Isaac','以撒','創 21:3','Gen 21:3'],
      ['以掃','Esau','Esau','以掃','創 25:25','Gen 25:25'],
      ['雅各','Jacob','Jacob','雅各','創 25:26','Gen 25:26'],
      ['約瑟','Joseph','Joseph','約瑟','創 30:24','Gen 30:24'],
    ],
    fact:['雙胞胎以掃先出生，雅各出來時還抓著哥哥的腳跟。','Esau came first. His twin Jacob followed, holding on to his heel.'],
  },
  {
    theme:'orbit', title:['哪顆星球最會轉？','Which planet spins fastest?'],
    basis:['自轉一圈大約要花多久？','Approximate time to spin once'],
    direction:['時間短 → 時間長','Shortest → longest'],
    cards:[
      ['木星','Jupiter','Jupiter','木星','9.9 小時','9.9 hours'],
      ['火星','Mars','Mars','火星','24.6 小時','24.6 hours'],
      ['水星','Mercury','Mercury','水星','59 天','59 days'],
      ['金星','Venus','Venus','金星','243 天','243 days'],
    ],
    fact:['金星自轉一圈，比它繞太陽一圈還久！','Venus spins once in more time than it takes to orbit the Sun!'],
  },
  {
    theme:'books', title:['四卷書，怎麼排回去？','Put these books back in order'],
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
]

export function orderRound(set, shuffle) {
  const ids = shuffle([0,1,2,3])
  if (ids.every((id,i) => id === i)) ids.push(ids.shift())
  const { cards, fact, ...prompt } = set
  return {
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
