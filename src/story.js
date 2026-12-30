// Seconds on the host's game clock. Only the host needs the cast and the score.
export const lengths = { intro: 25, solo: 7, draft: 8, team: 9, final: 8, podium: 25 }
export const scenes = {
  intro: {
    chapter: 'mission',
    title: ['序章', 'Prologue'],
    lines: [
      [0, '那天晚上，我第一次來到這裡。', 'It was my first time here.'],
      [2.35, '大家都已經坐好了，我不知道自己該坐在哪裡。', 'Everyone was seated. Where could I sit?'],
      [5.35, '突然，有人向我招了招手。', 'Then someone waved me over.'],
      [7.4, '「來，這個位子是留給你的。」', '“Come over. I saved you a seat.”'],
      [9.95, '桌上有三張卡。', 'Three cards lay on the table.'],
      [11.55, '第一張，考驗你的觀察力。', 'The first tests your powers of observation.'],
      [14.1, '第二張，考驗你和夥伴的默契。', 'The second tests how well you work together.'],
      [17.05, '第三張，還是一片空白。', 'The third is still blank.'],
      [19.6, '今晚的答案，由你親自寫下。', 'Tonight, you write the answer.'],
      [22.4, '歡迎來到，天選之夜。', 'Welcome to The Chosen Night.'],
    ],
  },
  solo: {
    chapter: 'cube',
    title: ['個人戰', 'Solo round'],
    lines: [
      [0, '第一張卡，考你的眼力。', 'The first card tests your eye.'],
      [3, '別漏了藏在背後的方塊。', 'Count the cubes hidden at the back, too.'],
    ],
  },
  draft: {
    chapter: 'rank',
    title: ['隊長選秀', 'Team draft'],
    lines: [
      [0, '第二張卡翻開了。', 'The second card turns over.'],
      [2.8, '剛才的對手，你想邀請誰坐在身旁？', 'Which of your rivals would you invite to sit beside you?'],
    ],
  },
  team: {
    chapter: 'bible',
    title: ['團隊戰', 'Team round'],
    lines: [
      [0, '坐近一點。每個人手裡，都有一部分的故事。', 'Move closer. Each of you holds a piece of the story.'],
      [5.1, '把線索，說給隊友聽。', 'Share your clues with your team.'],
    ],
  },
  final: {
    chapter: 'standings',
    title: ['最後抉擇', 'Final call'],
    lines: [
      [0, '最後一張卡，留給你自己。', 'The last card is yours alone.'],
      [3.8, '守住積分，還是再冒一次險？', 'Keep your points or take one last chance?'],
    ],
  },
  podium: {
    chapter: 'end',
    title: ['今夜揭榜', 'Tonight’s winners'],
    lines: [
      [0, '所有的選擇，都已經寫下。', 'Every choice has been made.'],
      [2.6, '現在，揭曉今晚的名次。', 'Let’s meet tonight’s winners.'],
      [5.5, '', ''],
      [
        15.6,
        '那晚，我終於在第三張卡上，寫下了這句話。',
        'That night, I finally wrote these words on the third card.',
      ],
      [20.8, '「下一次，換我，替你留一個位子。」', '“Next time, I’ll save you a seat.”'],
    ],
  },
}

// Competition ranking can skip places. Announce only real ranks, including all ties.
// A single timeline for projection, narration, card turns and their sound cues.
export const turns = scenes.intro.lines.slice(5, 8).map(([at]) => at)
export const titleAt = scenes.intro.lines.at(-1)[0]
export const closingAt = scenes.podium.lines.at(-2)[0]
export const inviteAt = scenes.podium.lines.at(-1)[0]

export function winners(players) {
  const rows = []
  for (const rank of [3, 2, 1]) {
    const tied = players.filter((p) => p.rank === rank)
    if (tied.length) rows.push({ rank, score: tied[0].score, names: tied.map((p) => p.name) })
  }
  return rows.map((row, i) => ({ ...row, at: rows.length === 1 ? 6 : 5.5 + (5.5 * i) / (rows.length - 1) }))
}
