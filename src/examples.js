// Practice uses fixed examples, never a team's draw, answer or score.
export const examples = {
  cube: [
    ['這一堆有幾顆方塊？轉個角度看看，別漏掉背面。', 'How many cubes? Watch the back as the stack turns.'],
    ['把兩層拆開。底下有四顆，上面還有一顆。', 'Separate the layers. Four on the bottom and one on top.'],
    ['四加一，總共五顆。在手機輸入五，再按送出。', 'Four plus one is five. Type 5 and submit.'],
  ],
  side: [
    ['誰離開了埃及？是羅馬人，還是以色列人？', 'Who left Egypt, the Romans or the Israelites?'],
    ['假設你選了以色列人。按下送出，看到已收到，就完成了。', 'Pick the Israelites, submit and wait for “Received”.'],
    ['答對了！出埃及記十二章五十一節，說的是以色列人。', 'Correct! Exodus 12:51 says the Israelites left Egypt.'],
  ],
  first: [
    ['你選了第一區。這裡只有一個位子，卻來了三個人。', 'You picked zone A. Three players want its one seat.'],
    ['第二區有兩個位子，現在只有一人。趁這個機會換過去！', 'B has two seats and only one player. Switch to B!'],
    ['第一區兩人搶一席，都沒分。第二區剛好坐滿，兩人都得分。', 'A is over capacity and scores zero. Both players in B score.'],
  ],
  bible: [
    ['示範題，猜一個人。上帝吩咐他造一艘大船。', 'Practice • Who am I? God told him to build a huge boat.'],
    ['他帶著家人和動物上船。', 'He took his family and animals aboard.'],
    ['洪水退去之前，他放出一隻鴿子。', 'He sent out a dove before the floodwaters receded.'],
    ['答案是挪亞。第二條提示時答對，十分就能拿到八分。', 'Noah! On the second clue you would earn 8 of 10 points.'],
  ],
  art: [
    ['圖片會慢慢變清楚。這是哪一個聖經故事？', 'The picture will come into focus. Which Bible story is it?'],
    ['注意天上的星星，還有馬槽裡的嬰孩。想到了就請代表送出。', 'Look for the star and the baby in the manger. Have your speaker submit.'],
    ['答案是耶穌降生。越早看出來，答對的分數就越高。', 'The birth of Jesus! Earlier correct answers earn more points.'],
  ],
  paint: [
    ['第一棒抽到風箏。用不同顏色畫出來，不能寫字。', 'The first artist draws a kite in colour. No writing!'],
    ['下一棒看六秒，圖就會消失。記住它的形狀。', 'The next artist gets six seconds to remember this drawing.'],
    ['現在憑記憶重畫，再傳給最後一棒。', 'Redraw it from memory and pass it to the last player.'],
    ['最後一棒看到圖和字數，把猜到的名詞打出來。', 'The last player sees the picture and word length, then types a guess.'],
    ['風箏，猜對了！全隊一起得分。', 'Kite is correct! The whole team scores.'],
  ],
}

export const exampleCount = (kind, version) =>
  version >= 9 || (version === 8 && kind === 'bible') ? (examples[kind]?.length ?? 0) : 0

const choices = {
  side: [['羅馬人', 'Romans'], ['以色列人', 'Israelites']],
  bible: [['摩西','Moses'], ['挪亞','Noah'], ['大衛','David'], ['彼得','Peter']],
  art: [['巴別塔','Tower of Babel'], ['好撒馬利亞人','Good Samaritan'], ['耶穌降生','Birth of Jesus'], ['十誡','Ten Commandments']],
}
function options(kind, en, reveal, selected) {
  const key = kind === 'art' ? 2 : 1
  return '<div class="sample-options">' + choices[kind].map((pair, i) => {
    const highlight = i === key && (reveal || selected)
    return '<div data-choice="' + 'ABCD'[i] + '" class="' + (highlight ? 'chosen' : '') + '"><b>' + 'ABCD'[i] + '</b>' +
      pair[+en] + (highlight ? '　✓' : '') + '</div>'
  }).join('') + '</div>'
}

// Two independent sketches show what changes after the handoff.
function sketch(step) {
  const paths = step <= 2 ? [
    'M230 35 97 112 212 262 350 142Z', 'M230 35 212 262 M97 112 350 142',
    'M212 262 Q263 322 172 338 Q53 354 111 407', 'M189 289 244 310 246 279 189 307Z',
  ] : [
    'M205 39 84 134 252 247 345 107Z', 'M205 39 252 247 M84 134 345 107',
    'M252 247 Q313 311 177 326 Q95 335 156 403', 'M239 273 291 290 287 260 250 301Z',
  ]
  return '<svg viewBox="0 0 440 440" class="sketch' + ([1,3].includes(step) ? ' drawing' : '') +
    '" fill="none" stroke-width="10" stroke-linejoin="round" stroke-linecap="round">' +
    paths.map((d,i) => '<path pathLength="1" style="--i:' + i + '" stroke="' +
      ['#166ee8','#e63245','#102239','#ff8318'][i] + '" d="' + d + '"/>').join('') + '</svg>'
}

function seats(step, en, ordered) {
  const moved = step > 1
  const you = '<i class="you">' + (en ? 'You' : '你') + '</i>'
  return '<div class="seat-demo">' + ['A','B'].map((name,i) => {
    const here = i === Number(moved)
    const count = 2 - i + Number(here)
    const shown = step === 2 ? '<span class="old-count">' + (3 - 2*i) + '</span><span class="new-count">' + count + '</span>' : count
    return '<div><b>' + name + '　' + shown + ' / ' + (i+1) + '</b><div>' +
      '<i></i>'.repeat(2-i) + (here ? you : '') + '</div>' +
      (step < 3 ? '' : '<strong>' + (i && ordered ? (en ? '21 / 17.85 pts' : '21、17.85 分') : (i ? 21 : 0) + (en ? ' pts each' : ' 分／人')) + '</strong>') + '</div>'
  }).join('') + '</div>'
}

export function exampleView({kind, example: step, scoringVersion}, en = false) {
  const lines = examples[kind]
  const last = step === lines.length
  const t = (zh, english) => en ? english : zh
  let art, note = ''
  if (kind === 'cube') {
    art = '<canvas width="860" height="700"></canvas>'
    if (last) note = '4 + 1 = 5　✓'
  } else if (kind === 'side') {
    art = options(kind, en, last, step === 2)
    if (step === 2) note = t('送出 B → 已收到', 'Submit B → Received')
    if (last) note = t('正解　B', 'Answer　B')
  } else if (kind === 'first') {
    art = seats(step, en, scoringVersion >= 10)
    note = step === 1 ? t('人數 / 位子　A 區 28 分，B 區 21 分', 'Players / seats　A 28 pts • B 21 pts')
      : step === 2 ? t('換一次　A → B', 'Switch once　A → B') : scoringVersion >= 10 ? t('B 區先選 21 分，換入 17.85 分', 'B • First pick 21, switch 17.85') : t('A 超額　B 剛好坐滿', 'A over capacity • B full')
  } else if (kind === 'bible') {
    if (scoringVersion >= 10 && last) note = t('第二條提示時第一隊答對，可得 8 分', 'First correct on clue 2 earns 8 pts')
    art = '<div class="sample-hints">' + lines.slice(0,Math.min(3,step)).map((line,i) =>
      '<div><b>' + (10-2*i) + t(' 分',' pts') + '</b>' +
      line[+en].replace('示範題，猜一個人。','').replace('Practice • Who am I? ','') + '</div>').join('') + '</div>'
  } else if (kind === 'art') {
    art = '<div class="focusing"><img src="./art/example.svg" alt=""></div>'
  } else if (kind === 'paint') {
    art = sketch(step)
    note = [t('首棒　風箏', 'First artist • Kite'), t('看圖 6 秒','Look for 6 seconds'),
      t('憑記憶重畫','Redraw from memory'), t('末棒　□ □　2 個字','Guess　_ _ _ _　4 letters'),
      '<span class="typed">' + t('風箏','Kite') + '</span>　✓'][step-1]
  }
  const caption = kind === 'bible' && !last ? t('猜人物 · 提示 ', 'Who am I? • Clue ') + step + ' / 3' : lines[step-1][+en]
  return '<div class="walkthrough" data-answer="' + last + '" data-demo-kind="' + kind + '" data-step="' + step + '">' +
    '<div class="sample-visual">' + art + '</div><div class="sample-copy">' +
    '<small>' + t('示範題 · 不計分','Practice • No points') + '　' + step + ' / ' + lines.length + '</small>' +
    '<div class="sample-prompt">' + caption + '</div>' +
    (['bible','art'].includes(kind) ? options(kind, en, last) : '') +
    (note ? '<strong>' + note + '</strong>' : '') + '</div></div>'
}
