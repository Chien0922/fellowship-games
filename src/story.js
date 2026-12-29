// Seconds on the host's game clock. Only the host needs the cast and the score.
export const lengths = { intro: 35, solo: 7, draft: 8, team: 9, final: 8, podium: 25 }
export const scenes = {
  intro: {
    chapter: 'mission',
    title: ['序章', 'Prologue'],
    lines: [
      [0, '那天晚上，我是最後一個到的。', 'That night, I was the last to arrive.'],
      [4, '門一推開，整座大廳，只剩一個空位。', 'I opened the door. Only one seat was left in the hall.'],
      [8.4, '桌上，放著三張燙金的卡片。', 'Three gold-edged cards lay on the table.'],
      [12.2, '第一張問，你看見了什麼？', 'The first asked, “What do you see?”'],
      [15.9, '第二張問，你願意相信誰？', 'The second asked, “Who will you trust?”'],
      [19.5, '第三張，卻是空白的。', 'The third was blank.'],
      [22.7, '對面的人拉開椅子，笑著對我說，', 'Someone pulled out the chair, smiled and said,'],
      [26.5, '「這個位子，留給你。」', '“I saved you a seat.”'],
      [30, '歡迎來到，天選之夜。', 'Welcome to The Chosen Night.'],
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
export function winners(players) {
  const rows = []
  for (const rank of [3, 2, 1]) {
    const tied = players.filter((p) => p.rank === rank)
    if (tied.length) rows.push({ rank, score: tied[0].score, names: tied.map((p) => p.name) })
  }
  return rows.map((row, i) => ({ ...row, at: rows.length === 1 ? 6 : 5.5 + (5.5 * i) / (rows.length - 1) }))
}
