import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createParty } from '../src/engine.js'
import { chooseBank, matches, nouns, puzzles, stills, sceneBank } from '../src/party.js'

// One independently chosen positive and two negatives for each prompt.
// Keep the Chinese and English negatives even if a synonym is added later.
const examples = [
  ['方舟', 'Noah’s Ark', '船', 'boat'],
  ['彩虹', '虹', '顏色', 'sky'],
  ['綿羊', '小綿羊', '羊', 'goat'],
  ['獅子', '雄獅', '貓科', 'cat'],
  ['葡萄', 'grape', '水果', 'fruit'],
  ['駱駝', '雙峰駱駝', '馬', 'horse'],
  ['橄欖樹', 'olive trees', '樹', 'olive'],
  ['鴿子', '白鴿', '鳥', 'bird'],
  ['魚網', '漁網', '網', 'net'],
  ['王冠', '皇冠', '帽子', 'hat'],
  ['石版', '石板', '石頭', 'tablets'],
  ['號角', '角號', '樂器', 'instrument'],
  ['雨傘', '傘', '雨具', 'rain'],
  ['長頸鹿', 'giraffes', '鹿', 'deer'],
  ['珍珠奶茶', '珍奶', '奶茶', 'milk tea'],
  ['冰淇淋', '冰激凌', '冰', 'ice'],
  ['紅綠燈', 'traffic lights', '交通號誌', 'light'],
  ['腳踏車', '鐵馬', '車', 'vehicle'],
  ['直升機', '直昇機', '飛機', 'aircraft'],
  ['西瓜', 'watermelons', '瓜', 'melon'],
  ['消防車', '救火車', '卡車', 'truck'],
  ['向日葵', '太陽花', '花', 'flower'],
  ['摩天輪', '觀覽車', '輪子', 'wheel'],
  ['電風扇', '電扇', '扇子', 'fan'],
  ['太陽眼鏡', '墨鏡', '眼鏡', 'glasses'],
  ['鬧鐘', 'alarm clocks', '時鐘', 'clock'],
  ['望遠鏡', 'binoculars', '鏡子', 'lens'],
  ['手電筒', 'torch', '燈', 'light'],
  ['背包', '後背包', '包包', 'bag'],
  ['牙刷', '電動牙刷', '刷子', 'brush'],
  ['安全帽', '頭盔', '帽子', 'hat'],
  ['剪刀', '剪子', '刀', 'knife'],
  ['鑰匙', '鎖匙', '鎖', 'lock'],
  ['吉他', '木吉他', '琴', 'instrument'],
  ['手錶', '腕錶', '鐘', 'clock'],
  ['相機', '照相機', '鏡頭', 'lens'],
  ['章魚', '八爪魚', '烏賊', 'squid'],
  ['蝸牛', 'snails', '蛞蝓', 'slug'],
  ['蝴蝶', '蝶', '飛蛾', 'moth'],
  ['袋鼠', 'kangaroos', '老鼠', 'mouse'],
  ['大象', '象', '動物', 'animal'],
  ['企鵝', '皇帝企鵝', '鳥', 'bird'],
  ['烏龜', '陸龜', '鱉', 'reptile'],
  ['螃蟹', '蟹', '海鮮', 'lobster'],
  ['恐龍', 'dino', '龍', 'dragon'],
  ['蜜蜂', 'honey bee', '蜂', 'wasp'],
  ['兔子', 'bunny', '動物', 'animal'],
  ['鯨魚', '鯨', '魚', 'fish'],
  ['漢堡', 'burger', '麵包', 'bread'],
  ['甜甜圈', 'doughnut', '甜點', 'dessert'],
  ['鳳梨', '菠蘿', '水果', 'apple'],
  ['玉米', '玉蜀黍', '穀物', 'grain'],
  ['披薩', '比薩', '餅', 'pie'],
  ['蛋糕', '生日蛋糕', '甜點', 'dessert'],
  ['草莓', 'strawberries', '莓果', 'berry'],
  ['香蕉', 'bananas', '水果', 'fruit'],
  ['蘑菇', '洋菇', '菇類', 'fungus'],
  ['蘋果', '青蘋果', '水果', 'fruit'],
  ['胡蘿蔔', '紅蘿蔔', '蘿蔔', 'radish'],
  ['荷包蛋', '煎蛋', '蛋', 'egg'],
]

test('60 個名詞逐一檢查別名、泛稱、相近詞與跨題誤收', () => {
  const words = nouns.flat()
  assert.equal(words.length, 60)
  assert.deepEqual(words.map(w => w[0]), examples.map(row => row[0]))
  for (const [i, word] of words.entries()) {
    const [name, good, ...bad] = examples[i]
    assert.ok(matches(word, good), name + ' ← ' + good)
    for (const answer of [...bad, name + '嗎', '', '1', null, 1])
      assert.ok(!matches(word, answer), name + ' ← ' + answer)
    for (const answer of word)
      assert.deepEqual(words.filter(w => matches(w, answer)).map(w => w[0]), [name], answer)
  }
})

test('回報的救火車、英文奶茶與格式差異只按完整別名判分', () => {
  const find = name => nouns.flat().find(word => word[0] === name)
  for (const answer of ['救火車', '消防車', 'fire truck', 'ＦＩＲＥ－ＴＲＵＣＫ', 'Fire Engine'])
    assert.ok(matches(find('消防車'), answer), answer)
  for (const answer of ['珍珠奶茶', '波霸奶茶', 'bubble tea', 'Boba milk tea'])
    assert.ok(matches(find('珍珠奶茶'), answer), answer)
  for (const answer of ['奶茶', 'milk tea', 'ＭＩＬＫ－ＴＥＡ', '珍珠', 'tea', '珍朱奶茶'])
    assert.ok(!matches(find('珍珠奶茶'), answer), answer)
})

test('標點、英文冠詞與簡體字不影響判分，泛稱加上這些仍算錯', () => {
  const words = nouns.flat()
  const named = answer => words.filter(w => matches(w, answer)).map(w => w[0])
  for (const [answer, name] of [
    ['消防車。', '消防車'], ['「獅子」！', '獅子'], ['鑰匙…', '鑰匙'], ['Fire truck.', '消防車'], ['key?!', '鑰匙'],
    ['a lion', '獅子'], ['The Lion', '獅子'], ['an umbrella', '雨傘'], ['“a key”', '鑰匙'], ['Ａ ｆｉｒｅ－ｔｒｕｃｋ', '消防車'],
    ['狮子', '獅子'], ['红绿灯', '紅綠燈'], ['胡萝卜', '胡蘿蔔'], ['钥匙。', '鑰匙'], ['手表', '手錶'], ['长颈鹿', '長頸鹿'],
    ['直升飞机', '直升機'], ['太阳眼镜', '太陽眼鏡'], ['乌龟', '烏龜'], ['诺亚方舟', '方舟'], ['折叠伞', '雨傘'], ['后背包', '背包'],
  ]) assert.deepEqual(named(answer), [name], answer)
  for (const word of words)
    for (const answer of word)
      for (const variant of [answer + '。', '「' + answer + '」', ...(/^[a-z]/i.test(answer) ? ['a ' + answer, 'The ' + answer + '.'] : [])])
        assert.deepEqual(named(variant), [word[0]], variant)
  for (const [name, , ...bad] of examples)
    for (const answer of bad)
      for (const variant of [answer + '。', 'the ' + answer])
        assert.ok(!named(variant).includes(name), name + ' ← ' + variant)
  for (const answer of ['。', '？！', 'a', 'the', 'a.', '鸟', '鱼', '车', '龙', 'athe lion', 'alion'])
    assert.deepEqual(named(answer), [], answer)
})

test('16 題線索與 20 幅圖都有雙語題面、四個不同選項及獨立正解', () => {
  const riddles = puzzles(), scenes = stills()
  assert.equal(riddles.length, 16)
  assert.equal(scenes.length, 20)
  const images = new Set()
  for (const bank of [riddles, scenes]) {
    assert.equal(new Set(bank.map(q => q.id)).size, bank.length)
    for (const lang of [0, 1])
      assert.equal(new Set(bank.map(q => q.options[q.key][lang])).size, bank.length)
    for (const q of bank) {
      assert.match(q.citation, / · /)
      assert.equal(q.options.length, 4)
      for (const lang of [0, 1]) {
        assert.equal(new Set(q.options.map(pair => pair[lang])).size, 4)
        for (const pair of [q.q, ...q.options, q.why, ...q.clues ?? []]) assert.ok(pair[lang]?.trim())
      }
    }
  }
  for (const q of riddles) assert.equal(q.clues.length, 3)
  for (const q of scenes) {
    assert.match(q.id, /^s\d{2}$/)
    assert.equal(q.options[q.key].join('|'), sceneBank.find(([id]) => id === q.id)[1])
    const bytes = readFileSync('src/art/' + q.id + '.jpg')
    assert.equal(bytes.readUInt16BE(), 0xffd8)
    assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9)
    images.add(bytes.toString('base64'))
  }
  assert.equal(images.size, 20)
})

test('22 人連開十場，實際賽程相鄰兩場的正解、線索和場景都不重複', () => {
  let previous, last = new Set()
  for (let n = 0; n < 10; n++) {
    const bank = chooseBank(previous)
    const players = Array.from({length: 22}, (_, i) => ({ name: '玩家' + i, online: true, gender: i % 2 ? 'f' : 'm' }))
    const { plan } = createParty(players, [], () => 0, bank)
    const bible = plan.filter(q => q.kind === 'bible'), art = plan.filter(q => q.kind === 'art')
    assert.equal(bible.length, 8)
    assert.equal(art.length, 10)
    assert.deepEqual(bible.map(q => q.id), bank.ids.puzzles)
    assert.deepEqual(art.map(q => q.id), bank.ids.stills)
    const keys = [...bible, ...art].flatMap(q => [q.id, q.kind + q.options[q.key][0], ...(q.clues ?? []).map(pair => pair[0])])
    assert.equal(new Set(keys).size, keys.length)
    for (const key of keys) assert.ok(!last.has(key), key)
    last = new Set(keys)
    previous = JSON.parse(JSON.stringify(bank.ids))
  }
})

test('無效的上一場紀錄不會讓本場缺題', () => {
  for (const prior of [null, { puzzles: 'r3', stills: 10 }, { puzzles: puzzles().map(q => q.id), stills: ['s02','s02','removed'] }]) {
    const { ids } = chooseBank(prior)
    assert.equal(new Set(ids.puzzles).size, 8)
    assert.equal(new Set(ids.stills).size, 10)
    if (Array.isArray(prior?.stills)) assert.ok(!ids.stills.includes('s02'))
  }
})
