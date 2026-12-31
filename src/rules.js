import { orderRules } from './order.js'
import { chapters as partyChapters, previousChapters } from './party.js'
// The projector shows Chinese. A phone uses its selected language.
const fullChapters = [
  [
    ['intro'],
    ['怎麼贏？', 'How to win'],
    [
      '手機選答案，再按「確認送出」。看到「已收到」才算完成。',
      'Choose on your phone and confirm. Wait for “Received”.',
    ],
    [
      '前半各自爭取 400 分。分隊後一起拚 500 分，每人都加整隊的分數。',
      'Earn up to 400 on your own. After the draft everyone adds their team’s score, up to 500.',
    ],
    [
      '終局再算風險與秘密任務。總分最高者獲勝，同分並列。',
      'Final returns and mission bonuses decide the winner. Equal scores share a rank.',
    ],
    [
      '確認分隊前可掃碼或輸入六碼加入，最多 40 人。從下一個完整回合開始，不補分。分隊後只能回原座。',
      'Scan or enter the room code to join (40 max). Start with the next full round. Missed rounds score zero. Once teams are confirmed, only existing players can reconnect.',
    ],
  ],
  [
    ['mission'],
    ['秘密任務', 'Secret mission'],
    [
      '30 秒內私選一項，途中加入也能選，收題後不補選。達成加 60 分，沒選或失敗不扣分。',
      'Pick one before the 30-second timer ends, even if you just joined. Earn 60 points for success. No penalty for missing it.',
    ],
    [
      '觀察者在方塊、記憶各最多錯一題，只剩一題時須答對。冒險者要在席位爭奪中得分兩次，至少一次在 A 或 B。',
      'Observers may miss one per round in Cube and Memory. A lone question must be correct. Explorers score twice in Limited Seats, once in A or B.',
    ],
    [
      '預言者要猜中一位在終局投入前排進前四分之一的其他玩家。',
      'Predictor: choose someone else who will be in the top quarter before final stakes.',
    ],
  ],
  [
    ['cube'],
    ['透視方塊', 'Cube count'],
    ['看大螢幕上的旋轉方塊，數出全部小方塊。', 'Count every small cube in the rotating structure.'],
    [
      '每一柱都從底部堆滿，背後和下方被遮住的也要算。',
      'Columns are solid from the ground up. Include hidden cubes.',
    ],
    [
      '例如三柱高 1、2、3，就在手機輸入 6。不比手速。',
      'For columns of heights 1, 2 and 3, enter 6. Speed earns no bonus.',
    ],
  ],
  [
    ['side'],
    ['選邊站', 'Take a side'],
    [
      '20 秒內自己選一邊。可以移動表態，計分只認手機送出的答案。',
      'Choose a side in 20 seconds. Move if you like. Only phone submissions count.',
    ],
    [
      '「本節沒交代」也可能是正解。只看題目指定的經節。',
      '“Not stated” can be right. Consider only the passage named.',
    ],
    [
      '收題後公布分布與解釋。經文以 NIV 為準，手機可開啟出處。',
      'After the vote, see the split and explanation. NIV is the reference. Open the source on your phone.',
    ],
  ],
  [
    ['watch', 'memory'],
    ['瞬間記憶', 'Flash memory'],
    [
      '先看九宮格 12 秒，記住圖案、位置與順序。途中加入，從下次看圖開始。',
      'Study the grid for 12 seconds. Remember objects, positions and order. Late arrivals start with the next grid.',
    ],
    [
      '圖消失後才答題。看清楚題目要的是格號、圖案或原來的順序。',
      'After the grid disappears, check whether to choose a square, an object or the original sequence.',
    ],
    [
      '順序題由左往右選三項，點已選項目可以取消。全部正確才得分。',
      'For a sequence, tap three in order from the left. Tap again to undo. All three must match.',
    ],
  ],
  [
    ['first', 'port'],
    ['席位爭奪', 'Limited seats'],
    [
      '15 秒內初選，沒選就不能改選，本輪 0 分。接著有 25 秒談判，畫面只顯示初選人數，改選一次且保密。',
      'Pick in 15 seconds or score zero with no switch. Only initial counts are shown. Negotiate for 25 seconds and switch once in secret.',
    ],
    [
      'A 到 E 依序值 20、15、10、8、4 分，最後一輪加倍。超額時該區全員零分，E 不限人數。',
      'A to E pay 20, 15, 10, 8 and 4, doubled in the last round. Overcrowded zones score zero. E has no limit.',
    ],
    [
      '例如 A 限 2 人，最後 3 人就都沒分。沒初選不能改選。途中加入，從下一輪初選開始。',
      'If A holds two and three stay, all three score zero. No first pick means no switch. Late arrivals start next round.',
    ],
  ],
  [
    ['rank', 'draft', 'teams'],
    ['隊長選秀', 'Team draft'],
    [
      '以確認分隊時的人數為準。2–7 人同隊，8 人起選秀。',
      'The final headcount decides. Groups of 2–7 play as one team. With 8 or more, captains draft teams.',
    ],
    [
      '個人賽至少兩關交卷者優先當隊長。答錯也算，作廢題不算。不足再依序從一關、零關遞補。各組低分優先，同分抽籤。',
      'Captain priority goes to players who answered in 2+ solo chapters, then 1, then 0. Wrong answers count. Voided questions don’t. Lowest scores first in each group. Ties are random.',
    ],
    [
      '隊長輪流選人，選到最後一隊就往回選，換方向時可連選。每手 8 秒，選亮起的名字再確認，超時自動選。',
      'Reverse direction each round. The last captain picks again. Confirm in 8 seconds or the game picks for you.',
    ],
    [
      '灰色名字會使分隊失衡。各隊總人數、男女人數各自最多差一人。',
      'Grey names would prevent a balanced draft. Total size and each gender count differ by at most one.',
    ],
  ],
  [
    ['bible'],
    ['經文解碼', 'Bible clues'],
    [
      '隊員先讀出各自的線索，再一起推理。線索可能分散在不同手機上。',
      'Read your clues aloud, then reason together. Different phones can have different clues.',
    ],
    [
      '每隊每題只送一份答案，只有輪到的代表能送出。',
      'Discuss as a team. Only the current representative sends your answer.',
    ],
    [
      '看見「抽卡題」就把握機會，答對的隊伍三選一，沒答對的隨機拿一張。',
      'On a card question, teams with the right answer pick one of three. The rest get a random card.',
    ],
  ],
  [
    ['offer'],
    ['能力三選一', 'Pick a card'],
    [
      '隊員一起討論，隊長 20 秒內選一張。逾時自動拿第一張。',
      'Discuss the three choices. The captain has 20 seconds to pick. The first is the default.',
    ],
    [
      '代表手機會出現按鈕，每題最多一張。「保險」答錯仍得一半，「偷看」能看他隊目前的選擇。',
      'Your representative sees a button. One card per question. Insurance pays half on a wrong answer. Peek shows other teams’ picks.',
    ],
    [
      '「加倍」用於全能挑戰，要在上一題揭曉後、看題前宣告。沒答對扣 20 分，這關最低 0 分。',
      'Double works in Mixed Challenge. Declare it after the previous result, before seeing the question. A miss costs 20, never below 0 for the chapter.',
    ],
  ],
  [
    ['art'],
    ['名畫追焦', 'Art in focus'],
    [
      '看投影猜故事。每 2 秒清楚一階，原始分從 100 逐階降到 30。',
      'Identify the story on screen. Every 2 seconds the picture clears and the raw value drops from 100 to 30.',
    ],
    [
      '選項一開始就在手機上。代表送出的那一刻決定分值，各隊互不影響。',
      'The options are on your phone from the start. Your value is fixed when your representative submits.',
    ],
    [
      '共 20 秒。前 14 秒可用「看清一階」。答錯或未送出得零分。最後一幅抽卡。',
      'Use Focus before 14 seconds. Wrong or missing answers score zero at 20 seconds. Draw cards on the last picture.',
    ],
  ],
  [
    ['paint', 'guess'],
    ['傳畫接力', 'Drawing relay'],
    [
      '首棒看詞畫圖 45 秒。不能寫字、數字或注音，也不能說出答案。',
      'The first artist has 45 seconds. No writing, numbers, phonetic symbols or spoken hints.',
    ],
    [
      '中棒先看前畫 6 秒，再憑記憶重畫 35 秒。記得按送出。',
      'Middle artists study the last drawing for 6 seconds, then redraw for 35. Remember to send it.',
    ],
    [
      '末棒看最後一幅，20 秒內四選一。每輪猜中 50 分，共兩輪。',
      'The last player gets 20 seconds to pick one of four answers. Two relays, 50 points each.',
    ],
  ],
  [
    ['mix'],
    ['全能挑戰', 'Mixed challenge'],
    [
      '生活推理、圖像和聖經題輪流出現。一起討論，每題換代表送出。',
      'Solve everyday puzzles, visual challenges and Bible questions. Take turns submitting.',
    ],
    [
      '第 5 題是最後一次抽卡。手上的卡留到結束沒有加分，記得用完。',
      'Question 5 is the last card question. Unused cards are worth nothing, so spend them.',
    ],
    [
      '這關最多 200 分。其他計分關各 100 分，縮題後按有效題數換算。',
      'This chapter is worth 200. Other scoring chapters are worth 100 each. Shorter sets are scaled.',
    ],
  ],
  [
    ['standings', 'stake', 'reveal', 'end'],
    ['最後抉擇', 'Final call'],
    [
      '每人用自己的暫定總分選擇投入 0%、10% 或 20%。後半名次可選 30%。',
      'Risk 0%, 10% or 20% of your own score. The lower half can also choose 30%.',
    ],
    [
      '投入額等機率增加或減少 25% 或 50%。例如投入 100 分，最多賺或虧 50 分。',
      'Gain or lose 25% or 50% of your stake with equal odds. Risk 100 to gain or lose at most 50.',
    ],
    [
      '已收到的選擇斷線仍有效，沒送出按 0%。最後加任務獎勵，個人投入不影響隊伍榜。',
      'Received picks count even if you disconnect. No pick means 0%. Mission bonuses come last. Stakes do not affect team standings.',
    ],
  ],
]

// Rooms restored from v0.3.0 or earlier keep these lines, by chapter and line number.
const earlier = {
  first: {
    0: [
      '先用 15 秒秘密選一區。看完人數後有 10 秒可改一次，沒改就留在原區。',
      'Pick secretly in 15 seconds. After the counts appear you have 10 seconds to switch once or stay.',
    ],
    1: [
      'A 到 E 依序值 25、18、12、7、3 分。超額時該區全員零分，E 不限人數。',
      'A to E pay 25, 18, 12, 7 and 3. Overcrowded zones score zero. E has no limit.',
    ],
  },
  bible: {
    2: [
      '看見「抽卡題」就把握機會，每個答對的隊伍都能選卡。',
      'On a card question every team with a correct answer earns a pick.',
    ],
  },
  offer: {
    1: [
      '適用時代表手機會出現按鈕。每張用一次，每題最多一張。',
      'When eligible, the representative sees a button. One use per card, one card per question.',
    ],
    2: [
      '「再試一次」要先發動，第一次答錯才可重選，倒數不延長。',
      'Use Second Chance before submitting. A miss gives one retry on the same clock.',
    ],
  },
  art: {
    1: [
      '代表在前 19 秒內鎖分，才看得到選項。各隊獨立鎖定。',
      'Your representative must lock within 19 seconds to see the options. Teams lock independently.',
    ],
    2: [
      '鎖定後 5 秒內送出。答錯、未鎖或逾時都得零分。',
      'Submit within 5 seconds of locking. A miss, no lock or a timeout scores zero.',
    ],
  },
  mix: {
    1: [
      '第 5 題答對還能選卡，手上的舊卡也可以保留到最後。',
      'Question 5 earns a card if correct. You can save unused cards for later.',
    ],
  },
}

// Rooms opened on v0.4.0 or v0.5.0 keep the easier Observer and the smaller penalty.
const before4 = {
  mission: {
    1: [
      '觀察者在方塊、記憶各答對至少一半。冒險者要在席位爭奪中得分兩次，至少一次在 A 或 B。',
      'Observers need at least half right in both Cube and Memory. Explorers score twice in Limited Seats, once in A or B.',
    ],
  },
  offer: {
    2: [
      '「加倍」要在上一題揭曉後、看題前宣告，用於全能挑戰。沒答對扣 10 分，每關最低 0 分。',
      'Declare Double after the previous result, before seeing a Mixed Challenge question. A miss costs 10, never below 0 for the chapter.',
    ],
  },
}

// Keep the original pages for rooms restored with the longer running order.
const quickRules = {
  intro: [
    ['在手機選答案，按「確認送出」，看到「已收到」就完成。', 'Choose on your phone, confirm and wait for “Received”.'],
    ['先自己數方塊、選邊站、搶席位，每關最多 100 分。', 'Play solo first. Cube Count, Take a Side and Limited Seats are worth up to 100 each.'],
    ['保留個人分。分隊後一起解經文、猜名畫、傳畫接力，隊分同額加給每位隊員，最多 300 分。', 'Then play as a team: Bible clues, paintings and a drawing relay. Everyone adds their team’s score, up to 300.'],
    ['最後自己決定要押多少。總分最高的人獲勝，同分並列。', 'Choose your own final stake. Highest total wins. Ties share a rank.'],
  ],
  side: [
    ['看題目，在手機選一個答案送出。第一題 30 秒，之後每題 20 秒。', 'Choose and submit on your phone. The first question gives you 30 seconds, then 20.'],
    ['只看指定經節。「本節沒交代」也可能是正解。', 'Use the named passage only. “Not stated” can be correct.'],
    ['揭曉後看解釋和出處。英文經文以 NIV 為準。', 'See the explanation and source after each reveal. English references use the NIV.'],
  ],
  standings: [
    ['自己選要押幾成分數：0%、10% 或 20%。後半名次可押 30%。', 'Stake 0%, 10% or 20% of your score. The lower half may stake 30%.'],
    ['系統抽籤，押的分數會輸或贏 25% 或 50%，四種機會相同。', 'You win or lose 25% or 50% of the stake, all equally likely. The game draws the result.'],
    ['沒送出就不押，密約仍會生效。押分只影響個人排名。', 'No pick means no stake. Pacts still apply. Stakes only affect individual standings.'],
  ],
  offer: [
    ['四種能力隨機出現三張。隊長有 20 秒選一張，沒選就拿第一張。', 'Three of four cards appear at random. Captains have 20 seconds to pick one of three on their phone. The first is the default.'],
    ['猜名畫時，當題代表可在送出前用卡。按下即消耗，全隊只能用一次。', 'During Art in Focus, your representative can use the card before submitting. A tap spends the card for the whole team.'],
    ['卡片可以刪去兩個錯項、給提示、讓你答錯再試，或提前看清一階。', 'Cards remove two options, give a clue, allow a retry or sharpen the picture.'],
  ],
  art: [
    ['每 2 秒畫面變清楚，原始分從 100 降到 30。各畫取平均，手機顯示本題可加幾分。', 'The picture sharpens every 2 seconds. Raw points drop from 100 to 30. Your phone shows the gain after averaging.'],
    ['代表在 20 秒內送出，越早答對分越高。答錯或沒答得零分。', 'Your representative has 20 seconds. Earlier correct answers earn more. Wrong or missing answers earn zero.'],
    ['要用「看清一階」，請在前 14 秒按。整關最高 100 分。', 'Use Focus in the first 14 seconds. This chapter is worth up to 100 points.'],
  ],
}
const pactPage = [
  ['pact'],
  ['密約', 'Secret pact'],
  ['開場三選一，最後押分時才生效。沒選或晚到就是守護。', 'Pick one of three at the start. It takes effect at the final wager. Shield is the default, also for latecomers.'],
  ['守護：押分輸了不扣分。加碼：機率不變，押贏的分數翻倍。', 'Shield: a losing wager costs nothing. Boost: same odds, double the gain on a win.'],
  ['陷阱：指定一個人。押分前他在前四分之一（同分也算），就從他身上搶 20 分。同一人最多被搶 20 分。', 'Trap: name one player. If they are in the top quarter before the wagers (ties included), take 20 of their points. Nobody loses more than 20 to traps.'],
]
const shortChapters = ['intro', 'pact', 'cube', 'side', 'first', 'rank', 'bible', 'offer', 'art', 'paint', 'standings'].map((key) => {
  if (key === 'pact') return pactPage
  const [kinds, title, ...lines] = fullChapters.find(([keys]) => keys[0] === key)
  return [kinds, title, ...(quickRules[key] ?? lines)]
})

export function showRules(kind, lang, paused, version = 5, nextTitle, midway) {
  const chapters = version >= 8 ? [...partyChapters] : version >= 6 ? [...previousChapters] : version >= 5 ? [...shortChapters] : [...fullChapters]
  if (version >= 11) chapters.unshift(orderRules)
  if (kind === 'board' && nextTitle) chapters.unshift([
    ['board'], ['目前個人排名', 'Current standings'],
    ['按個人累計分數排名，同分並列。這一頁不用作答。', 'Ranked by total points. Ties share a rank. No action needed.'],
    [(midway ? '繼續' : '下一關') + ' · ' + nextTitle[0], (midway ? 'Continue' : 'Up next') + ' · ' + nextTitle[1]],
  ])
  const legacy = version === 1
  const dialog = document.createElement('dialog')
  dialog.className = 'rules'
  const label = (pair) => pair[+!!lang]
  let page = Math.max(
    0,
    chapters.findIndex(([kinds]) => kinds.includes(kind)),
  )
  function render() {
    const [kinds, title, ...lines] = chapters[page]
    if (version >= 10) {
      if (kinds.includes('first')) lines.push([
        '同區先選分高。留下保留原順序，換區排在新區最後。第一位拿區域滿分，之後逐名降到 85%。',
        'Earlier picks in each zone earn more. Stay to keep your place or switch to join the back. Scores drop from 100% to 85% of the zone value.',
      ])
      else if (kinds.includes('paint')) lines.push([
        '只比末棒猜對的順序。先猜對的隊伍分數較高，畫圖不用搶快。',
        'Only the order of correct final guesses matters. Draw at your own pace.',
      ])
      else if (['intro','cube','side','bible','art'].includes(kinds[0])) lines.push([
        '按主持端收到的答對順序計分。第一名拿當下最高分，之後逐名降到 85%。答錯不占名次。',
        'Correct answers count in the order the host receives them. The first earns the current maximum. Later scores decrease to 85%. Misses do not count.',
      ])
    }
    if (version < 4) Object.assign(lines, before4[kinds[0]])
    if (version < 3) Object.assign(lines, earlier[kinds[0]])
    if (legacy && kinds.includes('mission')) {
      lines[1] = [
        '本局觀察者方塊、記憶各對一題。冒險者在 A 或 B 區得分兩次。',
        'Observers solve one cube and one memory puzzle. Explorers score twice at A or B.',
      ]
    }
    if (legacy && kinds.includes('stake')) {
      lines[0] = [
        '本局可投入 0%、20% 或 50%。後半名次也可選 100%。',
        'Risk 0%, 20% or 50%. The lower half can also choose 100%.',
      ]
      lines[1] = [
        '投入額等機率增加或減少 50% 或 100%。',
        'Gain or lose 50% or 100% of your stake with equal odds.',
      ]
    }
    dialog.innerHTML =
      '<header><strong>' +
      label(['玩法', 'How to play']) +
      '　' +
      (page + 1) +
      ' / ' +
      chapters.length +
      '</strong><time></time><button id="exitRules">' +
      label(['返回', 'Back']) +
      ' ×</button></header>' +
      '<section><h2 id="ruleTitle">' +
      label(title) +
      '</h2><ol>' +
      lines
        .map(
          (pair) => '<li>' + pair[+!!lang] + '</li>',
        )
        .join('') +
      '</ol></section>' +
      '<nav><button id="prevRule" ' +
      (page === 0 ? 'disabled' : '') +
      '>‹ ' +
      label(['上一頁', 'Prev']) +
      '</button><select aria-label="' +
      label(['選擇關卡', 'Chapter']) +
      '">' +
      chapters
        .map(
          ([, name], i) =>
            '<option value="' + i + '" ' + (i === page ? 'selected' : '') + '>' + label(name) + '</option>',
        )
        .join('') +
      '</select><button id="nextRule" ' +
      (page === chapters.length - 1 ? 'disabled' : '') +
      '>' +
      label(['下一頁', 'Next']) +
      ' ›</button></nav>' +
      (paused ? '<p>遊戲已暫停，返回後按「繼續」</p>' : '')
    dialog.querySelector('#exitRules').onclick = () => dialog.close()
    dialog.querySelector('#prevRule').onclick = () => go(page - 1)
    dialog.querySelector('#nextRule').onclick = () => go(page + 1)
    dialog.querySelector('select').onchange = (e) => go(Number(e.target.value))
  }
  function go(i) {
    page = i
    render()
    dialog.querySelector('select').focus()
  }
  dialog.setAttribute('aria-labelledby', 'ruleTitle')
  dialog.onclose = () => dialog.remove()
  render()
  document.body.append(dialog)
  dialog.showModal()
}
