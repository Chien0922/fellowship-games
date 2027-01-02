import { shuffle } from './game.js'

const pair = text => text.split('|')
export const chapters = [
  [['intro'], ['今晚怎麼玩？', 'How to play'],
    ['個人先玩三關，分隊後再玩三關。每關 100 分，隊分加給每個人。', 'Play three solo chapters and three team chapters. Each is worth 100 points. Everyone receives their team score.'],
    ['題目配分隨機，全場相同。選好按送出，看到「已收到」才算完成。', 'Question values vary for everyone together. Submit and wait for “Received”.']],
  [['cube'], ['透視方塊', 'Count the cubes'],
    ['跟著旋轉看四面，從最底層開始數。每根柱子都堆滿，背面也要算。', 'Watch all four sides and count from the bottom. Stacks have no gaps. Include the back.'],
    ['在手機輸入總數。時間到，一起看每一層有幾顆。', 'Enter the total on your phone. When time runs out we will count each layer.']],
  [['side'], ['聖經二選一', 'Take a side'],
    ['自己讀題，選一個答案再送出。', 'Read the question, pick one answer and submit.'],
    ['留意題目問的是哪一節經文。送出後不能改。', 'Note the specific verse. A submitted answer is final.']],
  [['first','port'], ['席位爭奪', 'Limited seats'],
    ['選一區坐下。A 到 D 區分別有一、二、三、四個位子，E 區不限人數。', 'Pick a seat. Zones A to D fit 1, 2, 3 and 4 players. E is unlimited.'],
    ['看完人數可換一次，想留下不用按。最後如果兩人都坐 A 區，兩人都沒分。', 'You may switch once or do nothing to stay. If two finish in A, both score zero.']],
  [['rank','draft','teams'], ['隊長選秀', 'Team draft'],
    ['隊長輪流在手機選人。連選時，每次選一人，灰色名字已超出分隊名額。', 'Captains take turns. Confirm one person per pick, even on consecutive turns. Grey names would exceed the team quota.'],
    ['每次八秒，超時自動代選。其他人看大螢幕，選完和隊友坐在一起。', 'Eight seconds per pick, then automatic assignment. Watch for your name and sit with your team.']],
  [['bible'], ['聖經線索猜謎', 'Bible riddles'],
    ['全場看到相同的三條提示，每隔七秒多一條。一起討論。', 'Everyone sees the same clues. One more appears every seven seconds. Discuss together.'],
    ['每題由一位代表送出，越早答對分數越高。答錯零分。', 'One rotating teammate submits. Earlier correct answers earn more. Wrong answers score zero.']],
  [['art'], ['聖經經典場景', 'Bible scenes'],
    ['看大螢幕，圖片每兩秒變清楚一點。', 'Watch the big screen. The illustration sharpens every two seconds.'],
    ['一起猜故事，輪到的代表在手機作答。越早答對分數越高。', 'Discuss the story. Your rotating representative submits. Answer early for more points.']],
  [['paint','guess'], ['你畫我猜', 'Drawing relay'],
    ['首棒看名詞畫圖，中間每棒看前一張畫六秒，再憑記憶重畫。禁止文字、數字和注音。', 'Draw the secret noun. Middle players see the previous drawing for six seconds, then redraw it. No letters, numbers or characters.'],
    ['末棒看圖和字數，打字猜答案。請保密，猜完一起看各隊的畫。', 'The last player gets the picture and length, then types a guess. Keep it secret until the replay.']],
  [['end'], ['今夜揭榜', 'Final standings'],
    ['個人分加隊伍分，最高六百分。同分並列。', 'Solo plus team points, up to 600. Ties share a rank.'],
    ['手機可以下載自己的戰報。', 'Save your own scorecard on your phone.']],
]
// Saved rooms before v8 had variable seat limits and more than two choices.
export const previousChapters = chapters.map(row => {
  const [keys] = row
  if (keys[0] === 'side') return [keys, ['聖經選邊站','Take a side'], ...row.slice(2)]
  if (keys[0] === 'first') return [keys, row[1],
    ['先選一區坐下，看看各區有幾個位子。E 區不限人數。', 'Pick a zone. Check the seat limits. E has unlimited space.'],
    ['看到人數後可以換一次，留下不用按。最後人比位子多，這區就沒分。', 'Switch once or do nothing to stay. Overcrowded zones score zero.']]
  return row
})
export const chapterFor = (kind, version = 8) =>
  (version >= 8 ? chapters : previousChapters).find(([kinds]) => kinds.includes(kind))
export const nouns = [
  [
    '方舟|ark|挪亞方舟|諾亞方舟|挪亞的方舟|諾亞的方舟|noah’s ark', '彩虹|rainbow|虹',
    '綿羊|sheep|綿羊羔|小綿羊', '獅子|lion|獅|雄獅|母獅|lions|lioness',
    '葡萄|grapes|grape|一串葡萄|bunch of grapes', '駱駝|camel|單峰駱駝|雙峰駱駝|camels',
    '橄欖樹|olive tree|olive trees', '鴿子|dove|鴿|白鴿|pigeon|doves|pigeons',
    '魚網|fishing net|漁網|捕魚網|fishnet|fishing nets', '王冠|crown|皇冠|金冠|crowns',
    '石版|stone tablets|石板|十誡石版|十誡石板|stone tablet', '號角|horn|角號|號筒|羊角號|shofar|trumpet',
  ],
  [
    '雨傘|umbrella|傘|折疊傘|折傘|umbrellas', '長頸鹿|giraffe|giraffes',
    '珍珠奶茶|bubble tea|珍奶|波霸奶茶|粉圓奶茶|珍珠鮮奶茶|boba|boba tea|bubble milk tea|boba milk tea|pearl milk tea',
    '冰淇淋|ice cream|冰激凌|冰激淋|甜筒冰淇淋|ice cream cone',
    '紅綠燈|traffic light|交通號誌燈|交通燈|紅黃綠燈|traffic lights|stoplight',
    '腳踏車|bicycle|單車|自行車|鐵馬|bike|bicycles|bikes', '直升機|helicopter|直昇機|直升飛機|helicopters|chopper',
    '西瓜|watermelon|大西瓜|watermelons', '消防車|fire engine|救火車|滅火車|fire truck|fire engines|fire trucks',
    '向日葵|sunflower|太陽花|向陽花|sunflowers', '摩天輪|Ferris wheel|大摩天輪|觀覽車|Ferris wheels',
    '電風扇|electric fan|風扇|電扇|電動風扇|立扇|桌扇|electric fans',
  ],
  [
    '太陽眼鏡|sunglasses|墨鏡|太陽鏡|shades', '鬧鐘|alarm clock|alarm clocks',
    '望遠鏡|telescope|雙筒望遠鏡|單筒望遠鏡|天文望遠鏡|binoculars|telescopes',
    '手電筒|flashlight|手電|電筒|torch|flashlights',
    '背包|backpack|後背包|雙肩包|雙肩背包|rucksack|backpacks', '牙刷|toothbrush|電動牙刷|toothbrushes',
    '安全帽|helmet|頭盔|安全頭盔|工地安全帽|hard hat|helmets', '剪刀|scissors|剪子|一把剪刀|pair of scissors',
    '鑰匙|key|鎖匙|鑰匙串|keys', '吉他|guitar|結他|木吉他|電吉他|guitars|acoustic guitar|electric guitar',
    '手錶|watch|腕錶|手表|腕表|wristwatch|watches', '相機|camera|照相機|數位相機|cameras|digital camera',
  ],
  [
    '章魚|octopus|八爪魚|八爪章魚|octopuses', '蝸牛|snail|小蝸牛|snails',
    '蝴蝶|butterfly|蝶|彩蝶|butterflies', '袋鼠|kangaroo|大袋鼠|kangaroos',
    '大象|elephant|象|非洲象|亞洲象|elephants', '企鵝|penguin|小企鵝|皇帝企鵝|penguins',
    '烏龜|turtle|龜|陸龜|海龜|tortoise|turtles|sea turtle', '螃蟹|crab|蟹|crabs',
    '恐龍|dinosaur|暴龍|霸王龍|dino|dinosaurs', '蜜蜂|bee|小蜜蜂|honeybee|bees',
    '兔子|rabbit|兔|小白兔|小兔子|bunny|rabbits', '鯨魚|whale|鯨|藍鯨|whales',
  ],
  [
    '漢堡|hamburger|漢堡包|起司漢堡|burger|cheeseburger|hamburgers|burgers',
    '甜甜圈|donut|doughnut|donuts|doughnuts', '鳳梨|pineapple|菠蘿|pineapples',
    '玉米|corn|玉米棒|玉米棒子|玉蜀黍|苞米|maize|corn on the cob',
    '披薩|pizza|比薩|披薩餅|比薩餅|pizzas', '蛋糕|cake|生日蛋糕|birthday cake|cakes',
    '草莓|strawberry|士多啤梨|strawberries', '香蕉|banana|一串香蕉|bananas',
    '蘑菇|mushroom|洋菇|白蘑菇|mushrooms', '蘋果|apple|紅蘋果|青蘋果|apples',
    '胡蘿蔔|carrot|紅蘿蔔|紅蘿卜|胡蘿卜|carrots', '荷包蛋|fried egg|煎蛋|煎荷包蛋|太陽蛋|sunny side up egg|fried eggs',
  ],
].map(group => group.map(pair))
// Traditional to simplified, for the characters the bank uses. Add a pair when a new noun needs one.
const simplified = new Map('亞亚 諾诺 綿绵 獅狮 駱骆 駝驼 單单 雙双 欖榄 樹树 鴿鸽 魚鱼 網网 漁渔 誡诫 號号 傘伞 疊叠 長长 頸颈 圓圆 鮮鲜 紅红 綠绿 燈灯 誌志 黃黄 腳脚 車车 鐵铁 馬马 機机 昇升 飛飞 滅灭 陽阳 輪轮 觀观 覽览 電电 風风 動动 鏡镜 鬧闹 鐘钟 遠远 後后 頭头 鑰钥 鎖锁 結结 錶表 數数 蝸蜗 鵝鹅 烏乌 龜龟 陸陆 龍龙 鯨鲸 藍蓝 漢汉 鳳凤 蘿萝 薩萨 餅饼 蘋苹 蔔卜'.split(' ').map(pair => [...pair]))
const normalize = s => s.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}]/gu, '').trim()
  .replace(/^(an?|the)\s+/u, '').replace(/\s/gu, '').replace(/\p{Script=Han}/gu, c => simplified.get(c) ?? c)
export const matches = (word, answer) => typeof answer === 'string' && word.some(s => normalize(s) === normalize(answer))

// Each scene has an opaque filename. Only the host draws from the bank.
export const sceneBank = [
  ['s81','摩西分紅海|Crossing the Red Sea','出埃及記 14:21–22 · Exodus 14:21–22','海水分開，以色列人走過乾地。|The Israelites crossed on dry ground.'],
  ['s16','大衛與歌利亞|David and Goliath','撒母耳記上 17:49 · 1 Samuel 17:49','大衛用機弦甩出一顆石頭，擊倒歌利亞。|David struck Goliath with a stone from his sling.'],
  ['s72','但以理在獅子坑|Daniel in the lions’ den','但以理書 6:22 · Daniel 6:22','上帝差遣使者封住獅子的口。|God sent an angel to shut the lions’ mouths.'],
  ['s43','五餅二魚|Feeding the five thousand','約翰福音 6:9–13 · John 6:9–13','耶穌把餅和魚分給眾人，大家都吃飽了。|Jesus shared the bread and fish until everyone was full.'],
  ['s95','耶穌平靜風浪|Jesus calms the storm','馬可福音 4:39 · Mark 4:39','耶穌斥責風，風浪就平靜了。|Jesus rebuked the wind and the lake grew calm.'],
  ['s28','約拿與大魚|Jonah and the great fish','約拿書 1:17 · Jonah 1:17','約拿在大魚腹中三天三夜。|Jonah spent three days and nights inside the fish.'],
  ['s37','挪亞方舟|Noah’s ark','創世記 7:7–9 · Genesis 7:7–9','動物成雙成對，跟著挪亞進入方舟。|The animals entered the ark in pairs.'],
  ['s54','耶穌在水面行走|Jesus walks on water','馬太福音 14:25–27 · Matthew 14:25–27','耶穌在海面上走向門徒，叫他們不要害怕。|Jesus walked toward the disciples and told them not to fear.'],
  ['s69','撒該爬樹|Zacchaeus climbs a tree','路加福音 19:4–5 · Luke 19:4–5','撒該爬上桑樹，為了看見耶穌。|Zacchaeus climbed a sycamore tree to see Jesus.'],
  ['s03','浪子回頭|The lost son returns','路加福音 15:20 · Luke 15:20','父親遠遠看見兒子，跑過去抱住他。|The father saw his son far away and ran to embrace him.'],
  ['s02','雅各夢見天梯|Jacob’s dream','創世記 28:12 · Genesis 28:12','雅各夢見天使在通往天上的梯子上往來。|Jacob saw angels going up and down a stairway to heaven.'],
  ['s13','摩西與燃燒的荊棘|Moses and the burning bush','出埃及記 3:1–5 · Exodus 3:1–5','荊棘在燃燒，卻沒有燒掉。上帝從荊棘中呼喚摩西。|The bush was on fire but did not burn up. God called to Moses from it.'],
  ['s24','法老的女兒發現摩西|Pharaoh’s daughter finds Moses','出埃及記 2:3–6 · Exodus 2:3–6','法老的女兒打開河邊的蒲草箱，看見了小嬰兒。|Pharaoh’s daughter opened the basket from the reeds and saw a baby.'],
  ['s35','耶穌為門徒洗腳|Jesus washes his disciples’ feet','約翰福音 13:4–9 · John 13:4–9','耶穌拿毛巾束腰，倒水為門徒洗腳。|Jesus tied a towel around his waist and poured water to wash his disciples’ feet.'],
  ['s46','牧人尋回迷羊|The lost sheep','路加福音 15:4–6 · Luke 15:4–6','牧人找到了走失的羊，歡歡喜喜地把牠扛在肩上。|The shepherd found the lost sheep and joyfully carried it on his shoulders.'],
  ['s57','迦拿婚宴|The wedding at Cana','約翰福音 2:1–11 · John 2:1–11','婚宴上的酒用完了，耶穌把水變成酒。|When the wine ran out at a wedding, Jesus turned water into wine.'],
  ['s68','好撒馬利亞人|The good Samaritan','路加福音 10:30–35 · Luke 10:30–35','撒馬利亞人為傷者包紮，還把他送到旅店。|The Samaritan bandaged the wounded man and took him to an inn.'],
  ['s79','耶穌受洗|The baptism of Jesus','馬太福音 3:13–17 · Matthew 3:13–17','耶穌受洗後，看見上帝的靈像鴿子降下。|After his baptism, Jesus saw the Spirit of God descend like a dove.'],
  ['s80','拉撒路復活|Lazarus raised to life','約翰福音 11:43–44 · John 11:43–44','耶穌大聲呼喚拉撒路，他就裹著布走了出來。|Jesus called out to Lazarus, who came out wrapped in strips of linen.'],
  ['s91','掃羅在路上遇見主|Saul on the Damascus road','使徒行傳 9:1–6 · Acts 9:1–6','掃羅快到大馬士革時，天上忽然有光照著他。|A light from heaven flashed around Saul as he neared Damascus.'],
]
const riddles = [
  ['人物|person','西拉|Silas/彼得|Peter/約翰|John/馬可|Mark','使徒行傳 16:25 · Acts 16:25','那時是半夜。|It was midnight.','囚犯在聽我唱詩。|Prisoners heard me sing.','我和保羅一起禱告。|I prayed with Paul.'],
  ['動物|animal','烏鴉|Raven/鴿子|Dove/麻雀|Sparrow/老鷹|Eagle','列王紀上 17:4–6 · 1 Kings 17:4–6','我常常飛到溪旁。|I flew to a brook.','早晚各送一次食物。|I brought food morning and evening.','我送餅和肉給以利亞。|I fed Elijah bread and meat.'],
  ['地點|place','伯利恆|Bethlehem/拿撒勒|Nazareth/迦拿|Cana/耶利哥|Jericho','路加福音 2:4–7 · Luke 2:4–7','一對夫婦來這裡登記戶籍。|A couple came here to register.','這裡又叫大衛的城。|It is called the city of David.','馬利亞在這裡生下耶穌。|Mary gave birth to Jesus here.'],
  ['物品|object','機弦|Sling/弓箭|Bow/刀劍|Sword/長矛|Spear','撒母耳記上 17:49 · 1 Samuel 17:49','我能打中遠方的目標。|I hit distant targets.','一個牧羊少年使用我。|A young shepherd used me.','我把石頭甩向歌利亞。|I hurled a stone at Goliath.'],
  ['人物|person','約拿|Jonah/約瑟|Joseph/以利亞|Elijah/摩西|Moses','約拿書 1:1–3、17 · Jonah 1:1–3,17','我曾搭船出海。|I sailed away.','我想逃避去尼尼微的任務。|I fled my assignment to Nineveh.','一條大魚吞了我。|A great fish swallowed me.'],
  ['物品|object','彩虹|Rainbow/雲柱|Cloud pillar/方舟|Ark/石版|Tablets','創世記 9:13–16 · Genesis 9:13–16','我是立約的記號。|I signify a covenant.','挪亞看過我。|Noah saw me.','我在雨後的雲中有許多顏色。|My many colours span the clouds.'],
  ['地點|place','耶利哥|Jericho/巴別|Babel/伯利恆|Bethlehem/撒馬利亞|Samaria','約書亞記 6:15–20 · Joshua 6:15–20','有人繞著我的城牆走。|People marched around my walls.','第七天他們繞了七次。|On day seven they circled seven times.','號角和呼喊聲中，城牆倒塌了。|My walls fell at the trumpet and shout.'],
  ['事件|event','五餅二魚|Feeding the crowd/迦拿婚宴|Wedding at Cana/最後晚餐|Last Supper/平靜風浪|Calming the storm','約翰福音 6:9–13 · John 6:9–13','很多人坐在草地上。|Many sat on the grass.','一個孩子帶來食物。|A child brought food.','最後收了十二籃碎屑。|Twelve baskets were left over.'],
  ['人物|person','路得|Ruth/以斯帖|Esther/哈拿|Hannah/利百加|Rebekah','路得記 1:16–22 · Ruth 1:16–22','我離開了家鄉。|I left my homeland.','我決定跟著婆婆走。|I chose to go with my mother-in-law.','我從摩押陪拿俄米回到伯利恆。|I went with Naomi from Moab to Bethlehem.'],
  ['物品|object','嗎哪|Manna/無酵餅|Unleavened bread/葡萄乾|Raisins/麥穗|Wheat','出埃及記 16:14–15、31 · Exodus 16:14–15,31','人們在曠野吃我。|People ate me in the wilderness.','清晨露水散去，就看得見我。|I appeared as the morning dew lifted.','我像白色的芫荽籽，吃起來像蜜餅。|I looked like white coriander seed and tasted like honey wafers.'],
  ['地點|place','約旦河|Jordan/尼羅河|Nile/幼發拉底河|Euphrates/底格里斯河|Tigris','列王紀下 5:9–14 · 2 Kings 5:9–14','有人嫌我的水比不上家鄉的河水。|A visitor preferred the rivers back home.','先知吩咐他來這裡洗澡。|A prophet told him to wash here.','乃縵在我這裡浸了七次就得了醫治。|Naaman dipped in me seven times and was healed.'],
  ['人物|person','撒母耳|Samuel/大衛|David/約瑟|Joseph/以撒|Isaac','撒母耳記上 3:1–10 · 1 Samuel 3:1–10','那晚，燈還沒有熄滅。|The lamp was still burning that night.','有人一再叫我的名字。|Someone kept calling my name.','上帝呼喚我，我卻跑去找以利。|God called me, but I ran to Eli.'],
  ['物品|object','芥菜種|Mustard seed/麥粒|Wheat grain/葡萄籽|Grape seed/無花果|Fig','馬太福音 13:31–32 · Matthew 13:31–32','有人把我種在田裡。|Someone planted me in a field.','我長大後，飛鳥能在枝頭築巢。|Birds could nest in my branches once I grew.','耶穌用我這顆小小的種子比喻天國。|Jesus compared the kingdom of heaven to this tiny seed.'],
  ['人物|person','所羅門|Solomon/大衛|David/掃羅|Saul/希西家|Hezekiah','列王紀上 3:5–12 · 1 Kings 3:5–12','上帝在夢裡向我顯現。|God appeared to me in a dream.','我沒有求財富或長壽。|I asked for neither wealth nor long life.','我求智慧，好為百姓分辨是非。|I asked for wisdom to judge my people fairly.'],
  ['事件|event','五旬節|Pentecost/逾越節|Passover/住棚節|Tabernacles/普珥節|Purim','使徒行傳 2:1–4 · Acts 2:1–4','那一天，大家聚在一起。|Everyone gathered in one place that day.','屋裡響起一陣像強風吹過的聲音。|A sound like a strong wind filled the house.','眾人被聖靈充滿，說起別的語言。|Filled with the Holy Spirit, they spoke in other languages.'],
  ['人物|person','多馬|Thomas/彼得|Peter/安得烈|Andrew/腓力|Philip','約翰福音 20:24–28 · John 20:24–28','那天，其他門徒見到了主。|The other disciples saw the Lord that day.','我當時不在場，聽了也不信。|I was away and doubted their story.','耶穌邀我查看祂手上的釘痕。|Jesus invited me to see the nail marks in his hands.'],
]
export function puzzles() {
  return riddles.map(([what, choices, citation, ...hints], i) => {
    const [zh, en] = pair(what), [answer, ...rest] = choices.split('/').map(pair)
    const options = shuffle([answer, ...rest])
    const clues = hints.map(pair)
    return { id: 'r' + (i + 1), q: ['猜' + zh, 'Guess the ' + en], clues, citation, options, key: options.indexOf(answer), why: clues[2] }
  })
}
export function stills() {
  return sceneBank.map(([id, title, citation, why]) => {
    const options = shuffle([title, ...shuffle(sceneBank.filter(x => x[0] !== id)).slice(0, 3).map(x => x[1])])
    return { id, q: ['這是哪個故事？', 'Which story is this?'], citation, why: pair(why), key: options.indexOf(title), options: options.map(pair) }
  })
}

// Existing riddle IDs follow append-only source order, before any shuffle.
export function chooseBank(previous) {
  const draw = (all, count, last) => {
    const used = new Set(Array.isArray(last) ? last : [])
    const pool = shuffle(all)
    return [...pool.filter(q => !used.has(q.id)), ...pool.filter(q => used.has(q.id))].slice(0, count)
  }
  const clues = draw(puzzles(), 8, previous?.puzzles)
  const art = draw(stills(), 10, previous?.stills)
  return { puzzles: clues, stills: art, ids: { puzzles: clues.map(q => q.id), stills: art.map(q => q.id) } }
}

export const clueStep = 7000
export const stageOf = ms => Math.max(0, Math.min(2, Math.floor(ms / clueStep)))
export const clueValue = (max, step) => Math.round(max * [1, .8, .6][step])
export const sceneValue = (max, step) => Math.round(max * (10 - step) / 10)

// Draw all values before anyone answers. Reallocate shortened chapters in whole points.
export function assignValues(plan, only) {
  for (const kind of ['cube','side','port','bible','art','guess']) {
    if (only && only !== kind) continue
    const rounds = plan.filter(r => (r.kind === 'relay' ? 'guess' : r.kind) === kind && !r.void)
    const n = rounds.length
    // Give each question a distinct integer, then split the remaining points evenly.
    const spare = 100 - n * (n - 1) / 2
    const weights = shuffle(({ 1:[100], 2:[45,55], 3:[28,33,39], 4:[18,22,28,32], 5:[14,17,20,23,26] })[n]
      ?? rounds.map((_, i) => i + Math.floor((spare + i) / n)))
    rounds.forEach((r, i) => {
      r.worth = weights[i]
      if (kind === 'port') {
        const first = plan[plan.indexOf(r) - 1]
        first.worth = r.worth
        first.pays = r.pays = [1,.75,.6,.4,.2].map(f => Math.round(f * r.worth))
      }
    })
  }
}
