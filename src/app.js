import { rememberPhoto, clearPhotos, pickPhoto, showPhotos, portrait } from './photos.js'
import { bindOrder } from './order-view.js'
import { exampleCount } from './examples.js'
import { sessionLog, downloadRecap } from './recap.js'
import { chooseBank, stageOf } from './party.js'
import { timeline } from './conductor.js'
import { chart } from './observatory.js'
import { runCinema } from './cinema.js'
import { award, drawReport } from './report.js'
import { animals, colors, looks, validLook, lookOf, face, cheers } from './looks.js'
import { soundDesk } from './sound.js'
import { scenes } from './story.js'
import { showRules } from './rules.js'
import { encodeRoom } from './room.js'
import { checkpoints } from './checkpoints.js'
import { watchChannel } from './connection.js'
import { Relay } from './relay.js'
import { seatRecovery } from './recovery.js'
import QRCode from 'qrcode'
import {
  createParty,
  hostDraft,
  relayComplete, startHandoff,
  shortenPaint,
  cubeMaskAt,
  entryOpen,
  addLatePlayer,
  openChoices,
  advance,
  replayIntro,
  changeSender,
  receive,
  pause,
  seal,
  reveal,
  screen,
  retryPaint,
  nextIndex,
  remainingSeconds,
  trimTarget,
  trimRound,
  time,
} from './engine.js'
import { privatePack, art as paintings } from './deck.js'
import { sizes, teamName } from './draft.js'
import { downloads } from './media.js'
import { loadScene, images, picture, pixel } from './graphics.js'
import { animateRanks, $, esc, art, emblem, mark, titleBlock, board, receiptLabel, mobile, cheerBar, exampleCubes, stageGraphics, cubeClock, pageCount, icons, titleOf } from './views.js'

const app = $('#app'),
  prefix = 'chosen-night-v2-',
  url = new URL(location.href)
const clean = (v) =>
  v
    .toUpperCase()
    .replace(/[^A-Z2-9]/g, '')
    .slice(0, 6)
let code = clean(url.searchParams.get('room') || ''),
  peer,
  link,
  game,
  qr,
  invitation,
  extra = []
const peers = new Map(),
  seats = new Map()
let players = []
const connected = () => players.filter((p) => p.online)
const lastSent = new WeakMap()
const unanswered = new WeakMap()
const heartbeatMs = 2000, missedLimit = 3
const send = (c, data) => {
  if (!c?.open) return
  if (Number.isSafeInteger(data.revision)) lastSent.set(c, data.revision)
  c.send(data)
}
const button = (id, text, disabled = false) =>
  '<button type="button" id="' + id + '" ' + (disabled ? 'disabled' : '') + '>' + esc(text) + '</button>'
const click = (id, f) => {
  const b = $('#' + id)
  if (b) b.onclick = f
}
const moment = () => (game ? game.seq + ':' + game.phase : '')
// A native dialog freezes this page, so phones would take the host for offline.
// The game goes on behind this one. hostView drops it once its question is stale.
function ask(message, act) {
  $('dialog.ask')?.remove()
  const dialog = document.createElement('dialog')
  dialog.className = 'ask'
  dialog.dataset.moment = moment()
  dialog.innerHTML =
    '<p>' +
    esc(message) +
    '</p><nav>' +
    (act ? button('askNo', '取消') : '') +
    button('askYes', '確定') +
    '</nav>'
  document.body.append(dialog)
  // Holding the key that opened the dialog must not also click OK.
  dialog.onkeydown = (e) => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
  }
  dialog.onclose = () => dialog.remove()
  click('askNo', () => dialog.remove())
  click('askYes', () => {
    dialog.remove()
    act?.()
  })
  dialog.showModal()
  $('#askYes').focus()
}
const absent = () => players.filter((p) => !p.online && !p.left).map((p) => p.name)
// Leaving players behind needs a fresh answer if someone else drops meanwhile.
function askAbsent(message, act, again) {
  const before = absent().join('\n')
  const count = players.length
  ask(message, () => (players.length === count && absent().join('\n') === before ? act() : again()))
}
function confirmExclusion(act, again, teams) {
  const n = connected().length
  const k = teams ?? sizes(n)[0]
  const names = absent().map((name) => '「' + name + '」').join('、')
  askAbsent(
    '確定排除 ' + names + '？\n排除後剩 ' + n + ' 人，' +
      (teams ? '分成 ' : '預計分成 ') + k + ' 隊' + (k === 1 ? '，不進行選秀' : '') +
      '。被排除者本場無法回座。',
    act,
    again,
  )
  $('#askNo').focus()
}
let storageWarning = ''
function warning(s = '') {
  s = [storageWarning, s].filter(Boolean).join('　')
  $('#warn').textContent = s
  $('#warn').hidden = !s
}
function recall(key) {
  try {
    return sessionStorage.getItem(key)
  } catch (e) {
    console.warn(e.name)
    return null
  }
}
function remember(key, v) {
  try {
    if (v === null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, v)
  } catch (e) {
    storageWarning = tr('分頁儲存不可用，請勿重整', 'Storage unavailable. Stay on this page.')
    warning()
  }
}
let sound, pictures, audio, bank
let recap = sessionLog()
const playedMs = () => game ? Math.round(performance.now() - startAt) : 0
const noteEvent = (type,id) => recap.note(game, type, id, playedMs())
const bankKey = 'night-last-questions'
function nextBank() {
  try {
    return chooseBank(JSON.parse(localStorage.getItem(bankKey) || 'null'))
  } catch (e) {
    console.warn('No previous question set', e.name)
    return chooseBank()
  }
}
// Voice banks can contain more than one chapter. Keep this list in sync with zh.json.
const mediaLabels = {
  zh0:'共用講解', zh1:'二選一', zh2:'二選一', zh3:'二選一、猜謎、場景',
  zh4:'方塊、場景', zh5:'方塊、示範', zh6:'破冰', zh7:'猜謎、場景', cues:'音效',
}
const mediaStatus = '<span id="mediaStatus" role="status"></span><button type="button" id="retryMedia" hidden>重試素材</button>'
const waitingArt = () => game?.r.kind === 'art' && !game.explain && !game.void && !images.has(game.r.id)
function updateMedia() {
  const status = $('#mediaStatus')
  if (!status) return
  const failures = pictures.failureCount() + audio.failureCount()
  const image = pictures.progress(), voice = audio.progress()
  recap.media(playedMs(), image, voice, failures)
  const [pics, allPics] = image.split('/').map(Number)
  const [sounds, allSounds] = voice.split('/').map(Number)
  const total = allPics + allSounds
  const remaining = total - pics - sounds
  const percent = total ? Math.floor(100 * (pics + sounds) / total) : 0
  status.textContent = (total ? percent + '% · ' : '') + '圖片 ' + image + ' · 音訊 ' + voice + (failures ? ' · 待重試 ' + failures : '')
  const preload = $('#preload')
  if (preload) {
    const missing = new Set(audio.pending().flatMap(name => (mediaLabels[name] ?? '配樂').split('、')))
    if (!pictures.complete()) missing.add('場景圖片')
    const ready = !$('#start')?.disabled
    preload.textContent = (ready ? '可開始 · ' : '尚未開放 · ') + (missing.size ? '剩 ' + remaining + ' 項 · ' + [...missing].join('、') :
      voice === '0/0' ? '聲音關閉，未下載音訊' : '本場素材已就緒')
  }
  const retry = $('#retryMedia')
  retry.hidden = !(pictures.failed() || audio.failed())
  $('#options').toggleAttribute('data-media-error', !retry.hidden)
  retry.onclick = () => { pictures.retry(); audio.retry() }
  const waiting = $('#waitingArt')
  if (waiting) {
    if (!waitingArt()) return publish()
    waiting.disabled = !pictures.failed(game.r.id)
    waiting.textContent = waiting.disabled ? '圖片載入中' : '重試圖片'
    waiting.onclick = () => pictures.retry()
  }
}
const secondsPlayed = () => (game.duration - time(game)) / 1000
// The projector is Traditional Chinese only. A phone shows English once its player picks it.
let en = recall('night-lang') === 'en'
const tr = (zh, english) => (en && !hosting ? english : zh)
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  )
}
function showError(msg, recover = false) {
  app.innerHTML =
    '<section class="pairing"><h2>' + esc(msg) + '</h2>' +
    (recover ? button('recover', tr('取回原座位', 'Recover my seat')) : '') +
    button('again', recover ? tr('返回修改暱稱', 'Edit nickname') : tr('重新連線', 'Reconnect')) + '</section>'
  click('again', recover ? joinForm : () => location.reload())
  click('recover', () => connect(true))
}
const saves = checkpoints(window)
let roomKey = saves.tab,
  nextClock = 0
function clearCopy(key) {
  try {
    saves.remove(key)
  } catch (e) {
    console.warn(e.name)
    storageWarning = '清除失敗，請清除此網站的儲存資料'
    warning()
  }
}
function disableBackup() {
  const previous = roomKey
  roomKey = saves.tab
  clearCopy(previous)
}
function expired() {
  if (saves.valid(roomKey)) return false
  disableBackup()
  warning('本機備份已到期，目前僅保留本分頁')
  return true
}
let token,
  hosting = false,
  closing = false,
  presenceTimer
function save() {
  if (!hosting || closing) return
  try {
    expired()
    saves.write(
      roomKey,
      encodeRoom({
        game,
        recap: recap.data,
        bank: game ? undefined : bank,
        players,
        seats,
        code,
        token,
        revision,
        extra,
        page,
        pickSize,
        elapsed: game ? performance.now() - startAt : 0,
      }),
    )
  } catch (e) {
    console.warn(e.name)
    // A stale checkpoint could roll back a received action.
    if (roomKey !== saves.tab) {
      disableBackup()
      storageWarning = '本機備份失敗，請勿關閉分頁'
      warning()
      return save()
    }
    clearCopy(roomKey)
    storageWarning = '無法暫存本場，請勿重整'
    warning()
  }
}
const campus = '<span class="brand">' + emblem + '校園團契</span>'
function home(saved, backups) {
  const rooms = saved ? [saved, ...backups.filter((b) => b.code !== saved.code)] : backups
  const choices =
    rooms.length > 1
      ? '<select id="restoreRoom" aria-label="選擇房間">' +
        rooms.map((r, i) => '<option value="' + i + '">' + esc(r.code) + '</option>').join('') +
        '</select>'
      : ''
  app.innerHTML =
    '<article class="home" id="stage"><div class="poster"><div>' +
    campus +
    titleBlock +
    '<p class="invitation">先比眼力，再組隊解謎、畫圖猜題。</p>' +
    '<div class="actions">' +
    (rooms.length
      ? '<div class="restore">' +
        choices +
        button('resume', '回到房間' + (choices ? '' : rooms[0].code)) +
        '</div>'
      : '') +
    button('host', '主持開房　→') +
    button('join', '加入房間') +
    button('rules', '玩法') +
    '</div></div>' +
    '<figure class="sphere">' + chart + art + '</figure></div></article>'
  function openRoom(source) {
    if (
      saved?.key === saves.tab &&
      source !== saved &&
      !confirm('切換房間會清除目前分頁的房間暫存，確定繼續？')
    )
      return
    host(source)
  }
  click('resume', () => openRoom(rooms[Number($('#restoreRoom')?.value || 0)]))
  click('host', () => openRoom())
  click('join', joinForm)
  click('rules', hostRules)
}
function hostRules() {
  const playing = game?.phase === 'play' && !game.brief
  if (playing && game.paused === null) {
    pause(game)
    publish()
  }
  const kind = game?.scoringVersion >= 6 && game.r.scene === 'podium' ? 'end' : game?.scoringVersion >= 5 && game.r.kind === 'intro' ? 'intro' : scenes[game?.r.scene]?.chapter ?? game?.r.kind
  const upcoming = game?.plan.slice(nextIndex(game)).find((r) => r.kind !== 'board')
  const next =
    game?.phase === 'result' && !['rank', 'draft', 'end'].includes(kind)
      ? (scenes[upcoming?.scene]?.chapter ?? upcoming?.kind)
      : null
  showRules(kind === 'board' ? 'board' : next === 'relay' ? 'paint' : (next ?? kind),
    null, playing, game ? game.scoringVersion || 1 : 11, kind === 'board' ? titleOf(next === 'relay' ? 'paint' : next, game?.scoringVersion) : null, game?.r.midway)
}
// The bar keeps one large action. Everything the audience does not need sits in the options menu.
const primary = (id, zh, { quiet = false, disabled = false } = {}) =>
  '<button type="button" id="' + id + '" class="primary' + (quiet ? ' quiet' : '') + '" ' +
  (disabled ? 'disabled' : '') + '><b>' + esc(zh) + '</b>'  + '</button>'
let menuOpen = false
function showMenu(open, focus = false) {
  menuOpen = open
  const menu = $('#menu')
  if (!menu) return
  menu.hidden = !open
  $('#options').setAttribute('aria-expanded', String(open))
  if (focus) (open ? menu.querySelector('button,select') : $('#options'))?.focus()
}
function shell(body, { left = '', tools = '', main = '', menu = '', note = '' }) {
  app.innerHTML =
    '<article id="stage">' + body + '</article><footer><div class="left">' + left + '</div><div class="main">' + main +
    '</div><div class="tools">' + tools +
    '</div><button type="button" id="seatAlert" aria-live="polite" hidden></button><button type="button" id="options" aria-expanded="false" aria-controls="menu"><i aria-hidden="true"></i>選項</button>' +
    '<div id="menu" hidden><p>' + note + '</p><p>空白鍵：主要按鈕　P：暫停</p><h3>遊戲設定</h3>' + menu + '<h3>玩家管理</h3>' +
    button('manageSeats', '回座管理') + (game ? button('exportRecap', '下載匿名戰報') : '') +
    button('react', cheersOn ? '玩家表情 開' : '玩家表情 關') +
    '<h3>音效設定</h3>' + button('sound', '聲音') +
    '<h3>進階操作</h3>' + button('rules', '玩法') + button('full', '全螢幕') + '</div></footer>'
  for (const action of document.querySelectorAll('#menu :is(#void,#trim,#backup)')) $('#menu').append(action)
  click('seatAlert', () => { showMenu(false); recovery.manage() })
  showPhotos(app)
  sound.bind((off) => remember('night-muted', off ? '1' : null))
  click('options', () => showMenu(!menuOpen, true))
  click('react', () => {
    cheersOn = !cheersOn
    $('#react').textContent = cheersOn ? '玩家表情 開' : '玩家表情 關'
  })
  click('manageSeats', () => recovery.manage())
  click('exportRecap', () => downloadRecap(recap.report(game, playedMs())))
  showMenu(menuOpen)
  updateMedia()
  recovery.refresh()
}
// Capture runs before the item redraws the bar, so the new menu starts closed.
document.addEventListener(
  'click',
  (e) => {
    if (!menuOpen || e.target.closest('#options')) return
    if (!e.target.closest('#menu') || e.target.closest('#menu button')) showMenu(false)
  },
  true,
)
const greeted = new Set()
function crowd() {
  const here = connected()
  const html = here
    .map((p) => {
      const fresh = !greeted.has(p)
      greeted.add(p)
      return '<bdi class="named' + (fresh ? ' fresh' : '') + '"' + face(lookOf(p)) + '>' + esc(p.name) + '</bdi>'
    })
    .join('')
  return here.length ? '<div class="crowd" data-size="' + (here.length > 24 ? 's' : here.length > 12 ? 'm' : 'l') + '">' + html + '</div>' : ''
}
// Reactions live outside #app, which is redrawn with every update.
let cheersOn = true
const cheered = new WeakMap()
function showCheer(p, value) {
  const now = performance.now()
  if (!cheersOn || !Number.isInteger(value) || !cheers[value] || now - (cheered.get(p) ?? -Infinity) < 350) return
  cheered.set(p, now)
  let layer = $('#cheers')
  if (!layer) {
    layer = document.createElement('div')
    layer.id = 'cheers'
    layer.setAttribute('aria-hidden', 'true')
    document.body.append(layer)
  }
  if (layer.childElementCount >= 36) return
  const el = document.createElement('div')
  // Keep to the two edges, clear of the question and the QR code.
  el.style.left = (Math.random() < 0.5 ? 1 : 84) + Math.random() * 10 + '%'
  el.textContent = cheers[value]
  const name = document.createElement('small')
  name.textContent = p.name
  el.append(name)
  layer.append(el)
  setTimeout(() => el.remove(), 2800)
}
function lobby() {
  sound.sync({ phase: 'lobby' })
  const n = connected().length
  const missing = absent()
  shell(
    '<div class="poster"><div>' +
      mark +
      titleBlock +
      '<div class="join"><a target="_blank" rel="noopener" href="' +
      esc(invitation) +
      '"><small>掃碼加入</small><span class="network">' + (location.hostname === '127.0.0.1' ? '本機試玩' : '4G　5G　Wi-Fi') + '</span><br><code><strong>' +
      code +
      '</strong></code><br>' +
      '<b class="attendance">' + n + ' 人已加入 / 40</b>' +
      (players.length > n ? ' · 待回座 ' + (players.length - n) : '') +
      '</a><img alt="QR" class="qr" src="' +
      qr +
      '"></div></div>' +
      '<div class="stage-art">' + chart + art + crowd() + '</div>' +
      (missing.length
        ? '<aside class="absent"><strong>等候回座</strong>' +
          missing.map((name) => '<bdi>' + esc(name) + '</bdi>').join('') +
          '</aside>'
        : '') +
      '</div>',
    {
      left: '<span>' + (n < 2 ? '至少 2 人才能開始' : n < 8 ? '小場試玩 · 同隊' : '個人戰後選秀') +
        (extra.length ? '　✓ 已載入私人題 ' + extra.length + ' 題' : '') + '</span>',
      tools: '<div class="media-stack">' + mediaStatus + '<small id="preload"></small></div>',
      main: primary('start', '開始遊戲', { disabled: n < 2 || loading }),
      note: '全員交齊可提前換棒 · 同分頁可重整',
      menu:
        button('backup', roomKey === saves.tab ? '本機備份：關' : '本機備份：開 ✓') +
        button('pack', '私人題包 ' + extra.length) +
        '<input type="file" id="file" accept=".json" hidden>',
    },
  )
  click('backup', () => {
    const off = roomKey === saves.tab
    if (off && !navigator.locks)
      return warning('瀏覽器無法保護備份，請使用原分頁')
    ask(
      off
        ? '只在可信任的電腦啟用。此瀏覽器將保存暱稱、性別、作答、畫作、私人題包和回座憑證。使用此瀏覽器的人可復原本場。4 小時後失效，下次開啟清除。確定啟用？'
        : '移除本機備份？本場會繼續，只能在原分頁復原。',
      () => {
        if (off) roomKey = saves.enable(code)
        else disableBackup()
        save()
        lobby()
      },
    )
  })
  click('pack', () => $('#file').click())
  $('#file').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file || game) return
    loading = true
    lobby()
    try {
      if (file.size > 65536) throw Error('檔案超過 64 KB')
      const pack = privatePack(JSON.parse(await file.text()))
      extra = pack
      save()
      warning()
    } catch (err) {
      warning('題包未採用，請檢查格式與欄位。')
    } finally {
      loading = false
      if (!game) lobby()
    }
  }
  click('rules', hostRules)
  click('full', fullscreen)
  click('start', askStart)
}
function askStart() {
  if (connected().length < 2 || game || loading) return
  if (connected().length < players.length) confirmExclusion(start, askStart)
  else start()
}
function start() {
  const excluded = absent().map((name) => name.toLowerCase())
  for (const p of players.filter((p) => !p.online)) {
    players.splice(players.indexOf(p), 1)
    seats.delete(p)
  }
  game = createParty(players, extra, undefined, bank)
  try {
    localStorage.setItem(bankKey, JSON.stringify(bank.ids))
  } catch (e) {
    console.warn('Could not remember last question set', e.name)
    warning('瀏覽器無法記住上場題目，下一場可能重複')
  }
  game.excluded = excluded
  startAt = performance.now()
  publish()
}
function isBreakdown() {
  return game.r.kind === 'cube' && game.phase === 'result' && !game.void && game.scoringVersion >= 12
}
function cubeMinimum() {
  return 4200 + 1000 * (Math.max(...game.r.heights) - 1)
}
document.addEventListener('visibilitychange', () => {
  if (game && auto && isBreakdown()) auto.last = performance.now()
})
let revealUntil = 0
let auto, lastClue = ''
function runAuto(now) {
  if (!auto) return false
  const elapsed = Math.max(0, now - auto.last)
  auto.last = now
  const blocked = (isBreakdown() && document.hidden) || waitingArt() || auto.held || !connected().length || !!$('dialog[open]') || menuOpen || showInvite ||
    (game.r.kind === 'rank' && (drop || absent().length > 0))
  if (blocked) {
    if (!auto.blocked) sound.stop()
  } else if (sound.narrate(auto.voice, auto.elapsed) || isBreakdown()) {
    auto.elapsed += elapsed
    recap.progress(page, elapsed)
  }
  if (isBreakdown()) {
    const next = $('#next')
    if (next) {
      next.disabled = auto.elapsed < cubeMinimum()
      if (!next.disabled) next.removeAttribute('aria-label')
    }
  }
  if (game.r.kind === 'order' && auto.blocked !== blocked)
    $('#stage .order-stage, #stage .ord-demo')?.classList.toggle('frozen', blocked)
  if (game.example && auto.blocked !== blocked)
    $('#stage .walkthrough')?.classList.toggle('frozen', blocked)
  auto.blocked = blocked
  const label = $('#autoLeft')
  if (label) {
    const remaining = Math.ceil((auto.ms - auto.elapsed) / 1000)
    label.textContent = blocked ? '自動暫停' : remaining <= 0 ? '講解中' :
      remaining + ' 秒後' + ({ open:game.explain && game.r.kind !== 'draft' ? '繼續' : '開始', more:'翻頁', reveal:'揭曉', next:'前進', skip:'略過' })[auto.action]
  }
  if (auto.elapsed < auto.ms || blocked || sound.speaking(auto.voice,auto.elapsed)) return false
  if (auto.action === 'skip') {
    if (retryPaint(game, true)) publish()
    return true
  }
  const button = $('#' + auto.action)
  if (!button || button.disabled) return false
  const previous = auto
  button.click()
  // A depleted team or other exception may open a confirmation dialog.
  if (previous === auto) auto.held = true
  return true
}
let page = 0,
  revision = 0,
  startAt = 0,
  loading = false,
  pickSize = 0,
  drop = false
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch((e) => warning(e.message))
  else if (document.documentElement.requestFullscreen)
    document.documentElement
      .requestFullscreen()
      .catch(() => warning('無法進入全螢幕，請用瀏覽器全螢幕功能。'))
}
let showInvite = false
function toggleInvite() {
  showInvite = !showInvite
  displayInvite()
}
function displayInvite() {
  const trigger = $('#join-code')
  if (!trigger) showInvite = false
  trigger?.setAttribute('aria-expanded', String(showInvite))
  if (!showInvite) return $('#invite')?.remove()
  if ($('#invite')) return
  const panel = document.createElement('aside')
  panel.id = 'invite'
  panel.innerHTML =
    '<img id="join-qr" alt="QR" src="' + qr + '"><strong>' + code + '</strong>掃碼加入'
  app.prepend(panel)
}
function hostView() {
  const open = $('dialog.ask')
  if (open && open.dataset.moment !== moment()) open.remove()
  const s = screen(game),
    k = s.kind,
    playing = s.phase === 'play'
  const prior = $('#stage')?.dataset
  const changed = prior?.seq !== String(s.seq) || prior?.phase !== s.phase || prior?.brief !== String(!!s.brief) || prior?.explain !== String(!!s.explain) || prior?.example !== String(s.example ?? 0)
  const count = pageCount(s)
  page = changed ? 0 : Math.min(page, count - 1)
  const timing = timeline(s, game.r, page, count)
  if (!timing) auto = null
  else if (auto?.key !== timing.key) auto = { ...timing, elapsed: 0, last: performance.now(), held: false }
  if (s.online === s.present) drop = false
  const n = drop ? s.online : s.present
  let options = ''
  let extras = ''
  let teamCount = pickSize
  if (k === 'rank') {
    const ks = sizes(n)
    if (!ks.includes(pickSize)) pickSize = 0
    teamCount = pickSize || ks[0]
    options =
      '<select id="size" aria-label="隊數">' +
      ks
        .map(
          (i) =>
            '<option value="' +
            i +
            '" ' +
            (teamCount === i ? 'selected' : '') +
            '>' +
            i +
            ' 隊 · 每隊 ' +
            (n % i ? Math.floor(n / i) + '–' + Math.ceil(n / i) : n / i) +
            ' 人</option>',
        )
        .join('') +
      '</select>'
    const minority = drop
      ? Math.min(...['m', 'f'].map((v) => connected().filter((p) => p.gender === v).length))
      : s.minority
    if (minority < teamCount) options += '<span>可混合至多 ' + minority + ' 隊</span>'
    if (s.online < s.present)
      options += '<label><input type="checkbox" id="drop" ' + (drop ? 'checked' : '') + '>排除離線</label>'
  }
  if (playing && ['bible', 'mix', 'art'].includes(k))
    extras +=
      '<select aria-label="更換代表" id="delegate"><option value="">更換代表</option>' +
      game.teams
        .map((t) => '<option value="' + t.id + '">' + String.fromCharCode(t.id + 65) + ' 隊</option>')
        .join('') +
      '</select>'
  let main = ''
  let tools = ''
  const practice = exampleCount(k, s.scoringVersion)
  if (s.brief)
    main = s.explain && practice && s.example !== practice
      ? primary('open', !s.example ? '示範題 →' : s.example === practice - 1 ? '示範解答 →' : '繼續示範 →')
      : s.explain && k !== 'draft' && k !== 'order' ? primary('open', '讀題 →') : k === 'draft' ? primary('open', '開始選秀 →')
      : s.scoringVersion >= 6 || ['side', 'cube', 'bible', 'art'].includes(k) ? primary('open', '開始作答 →') : primary('open', '開放選擇 →')
  else if (playing) {
    // While paused, Resume is the one thing the host needs. Closing early stays a quieter choice.
    const zh =
      k === 'intro' ? '略過片頭'
      : k === 'scene' ? (s.scene === 'podium' ? '略過頒獎' : '略過過場')
      : k === 'draft' ? '替 ' + teamName(s.team) + ' 隊隨機選人'
      : '提前收題'
    if (s.paused) main = primary('pause', '繼續')
    else tools = button('pause', '暫停')
    if (s.paused) tools = button('close', zh, true)
    else main = primary('close', zh, { quiet: true })
  }
  if (playing && !s.scene && !s.online)
    main = primary(s.brief ? 'open' : 'pause', '全員離線，等待回座', { disabled: true })
  if (s.hostPick && !s.brief) {
    main = '<select id="subPick" aria-label="主持代選隊員">' + s.hostCandidates.map(id =>
      '<option value="' + id + '">' + esc(players[id].name) + (players[id].online ? '' : '（待回座）') + '</option>').join('') +
      '</select>' + button('hostPick', '主持代選')
    tools = ''
  }
  if (s.phase === 'sealed') {
    main = primary('reveal', '揭曉答案')
    if (['cube', 'side', 'memory', 'port', 'bible', 'art', 'mix'].includes(k)) extras += button('void', '取消本題')
  }
  if (s.phase === 'retry') {
    main = primary('retry', k === 'guess' ? '重開未交猜題' : '重開未交棒')
    if (s.canShorten) main += button('shorten', '沿用上張畫，縮短缺棒隊伍')
    tools = button('skipMissing', k === 'guess' ? '略過未猜隊伍' : '略過缺畫隊伍')
  }
  if (s.phase === 'result') {
    const next = game.plan[nextIndex(game)]
    const label = s.scoringVersion >= 6 && next?.scene === 'podium' ? ['今夜揭榜'] : next?.scene ? scenes[next.scene].title : titleOf(next?.kind, s.scoringVersion)
    // The two halves of Limited Seats and Flash Memory are one round to the players.
    const same = k === next?.kind || (k === 'port' && next?.kind === 'first') || (k === 'memory' && next?.kind === 'watch')
    main =
      k === 'rank'
        ? primary('next', teamCount > 1 ? '鎖定名單，看選秀說明' : '確認分隊')
        : same
          ? k === 'port'
            ? primary('next', '下一輪 →')
            : primary('next', '下一題 →')
          : primary('next', label ? label[0] + ' →' : '下一步 →')
  }
  if (s.phase === 'result' && k === 'intro') extras += button('replay', '重播片頭')
  if (s.phase === 'end') main = primary('finish', '結束房間', { quiet: true })
  const target = trimTarget(game)
  const unit = target?.kind === 'paint' ? '輪' : '題'
  if (target) extras += button('trim', '縮減' + titleOf(target.kind, game.scoringVersion)[0] + ' 1 ' + unit)
  if (auto) tools += '<span id="autoLeft"></span>' + button('holdAuto', auto.held ? '繼續' : '暫停')
  if (count > 1) tools += button('prev', '‹') + '<span class="page">' + (page + 1) + ' / ' + count + '</span>' + button('more', '›')
  // The next hand replaces the whole stage. Measure the moving name before that happens.
  const animate = changed && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const handoff = animate && prior?.kind === 'bible' && k === 'offer' && s.brief
    ? [...document.querySelectorAll('.sides .right')].map(el => [el.dataset.who, el.querySelector('.named')?.getBoundingClientRect()])
    : []
  const picked = animate && prior?.kind === 'draft' && !s.brief
    ? s.players?.find((p) => p.team >= 0 && $('.pool [data-seat="' + p.id + '"]'))
    : null
  const playerSelector = picked && '[data-seat="' + picked.id + '"]'
  const from = picked && $('.pool ' + playerSelector).getBoundingClientRect()
  const activeTeams = game.teams.map(t => {
    const n = t.ids.filter(id => players[id].online).length
    return '<span' + (n < t.ids.length ? ' class="short"' : '') + '>' + teamName(t.id) + ' ' + n + '/' + t.ids.length + '</span>'
  }).join(' ')
  shell(board(s, page), {
    left: (entryOpen(game) ? button('join-code', 'QR · ' + code) : '') +
      '<div class="media-stack"><span id="mediaStatus"></span><small id="liveTeams">' + activeTeams + '</small></div>',
    tools: options + tools,
    main: waitingArt() ? primary('waitingArt', '圖片載入中', {disabled:true}) : main,
    menu: button('retryMedia', '重試素材') + extras,
    note: '<span id="elapsed"></span>',
  })
  click('shorten', () => { if (shortenPaint(game)) publish() })
  click('hostPick', () => {
    const id = Number($('#subPick').value)
    ask('確定由主持人代選 ' + players[id].name + '？', () => {
      if (hostDraft(game, id)) closeRound()
      else hostView()
    })
  })
  click('holdAuto', () => {
    auto.held = !auto.held
    auto.last = performance.now()
    $('#holdAuto').textContent = auto.held ? '繼續' : '暫停'
    if (auto.held) sound.stop()
  })
  click('join-code', toggleInvite)
  for (const [team, start] of handoff) {
    const captain = $('.sides [data-who="' + team + '"] .named')
    if (!captain || !start) continue
    const end = captain.getBoundingClientRect()
    const beam = document.createElement('i')
    beam.className = 'handoff'
    beam.setAttribute('aria-hidden', 'true')
    document.body.append(beam)
    const frame = rect => ({
      transform: 'translate(' + rect.x + 'px,' + rect.y + 'px)', width: rect.width + 'px', height: rect.height + 'px',
    })
    beam.animate([frame(start), { ...frame(end), offset: .7 }, { ...frame(end), opacity: 0 }],
      {duration: 950, easing: 'ease-out'}).onfinish = () => beam.remove()
  }
  if (from) {
    const name = $('.roster ' + playerSelector)
    const to = name.getBoundingClientRect()
    name.animate([
      { transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px)', color: 'var(--signal)' },
      { transform: 'translate(0,0)' },
    ], { duration: 480, easing: 'ease-out' })
    name.parentElement.animate([
      { boxShadow: 'inset 0 0 0 2px var(--signal), 0 0 24px #efc98188' }, { boxShadow: 'none' },
    ], { duration: 1450, delay: 300 })
  }
  displayInvite()
  Object.assign($('#stage').dataset, { kind: k, phase: s.phase, seq: s.seq, scene: s.scene ?? '', brief: String(!!s.brief), explain: String(!!s.explain), example: s.example ?? 0, page })
  // Each team's drawings play back in order when the host turns to them.
  if (!changed && (s.chains || s.scoringVersion >= 6) && prior?.page !== String(page)) $('#stage').classList.add('enter')
  if (changed && (!s.paused || s.brief)) $('#stage').classList.add('enter')
  animateRanks(s, page)
  // A presence update can rebuild the footer during the same reveal.
  if (changed) revealUntil = s.phase === 'result' && !s.void && ['side', 'cube', 'memory', 'port', 'bible', 'art', 'guess', 'mix'].includes(k)
    ? performance.now() + (k === 'guess' && s.chains ? 4300 : s.options ? 2600 : 1500) : 0
  const forward = $('#next')
  if (forward && isBreakdown()) {
    forward.disabled = auto.elapsed < cubeMinimum()
    if (forward.disabled) forward.setAttribute('aria-label', '揭曉中')
  } else if (forward && revealUntil > performance.now()) {
    forward.disabled = true
    forward.setAttribute('aria-label', '揭曉中')
    const remaining = Math.ceil(revealUntil - performance.now())
    forward.style.setProperty('--remaining', remaining + 'ms')
    setTimeout(() => {
      forward.disabled = false
      forward.removeAttribute('aria-label')
    }, remaining)
  }
  sound.sync(s, page)
  if (s.hints && !s.paused) {
    lastClue = s.seq + ':' + s.hints.length
    if (changed || prior?.hints !== String(s.hints.length) || prior?.paused === 'true')
      sound.clue(s.hints.at(-1)[0])
  }
  $('#stage').dataset.hints = String(s.hints?.length ?? 0)
  $('#stage').dataset.paused = String(s.paused)
  if ($('#delegate'))
    $('#delegate').onchange = (e) => {
      if (e.target.value === '') return
      menuOpen = false
      if (changeSender(game, Number(e.target.value))) publish()
      else {
        e.target.value = ''
        ask('該隊已交卷或沒有其他在線隊員。')
      }
    }
  click('replay', () => {
    if (replayIntro(game)) publish()
  })
  if ($('#size'))
    $('#size').onchange = (e) => {
      pickSize = Number(e.target.value)
      hostView()
    }
  if ($('#drop'))
    $('#drop').onchange = (e) => {
      drop = e.target.checked
      pickSize = 0
      hostView()
    }
  click('rules', hostRules)
  click('full', fullscreen)
  click('prev', () => {
    page = (page + count - 1) % count
    hostView()
  })
  click('more', () => {
    page = (page + 1) % count
    hostView()
  })
  click('open', () => {
    if (openChoices(game)) publish()
  })
  click('pause', () => {
    pause(game)
    publish()
  })
  click('close', () => {
    if (k === 'draft') return ask('確定替 ' + teamName(s.team) + ' 隊隨機選一位符合名額的隊員？確認後立即結束這一手。', closeRound)
    if (k === 'port') return ask('確定結束改選？未回覆的人會留在原區。', closeRound)
    ask(s.scene ? '確定略過這段演出？' : '確定立即收題？未送出的答案不計分。', closeRound)
  })
  click('void', () => {
    ask(s.scoringVersion >= 6 ? '取消這題並重新換算本關分數？' : '取消這題並返還能力？', () => {
      if (!reveal(game, true)) return ask('必須保留任務所需回合。')
      publish()
    })
  })
  click('retry', () => {
    retryPaint(game)
    publish()
  })
  click('skipMissing', () => {
    ask(s.missing.map(teamName).join('、') + (k === 'guess' ? ' 隊未猜題，本輪將得 0 分。確定略過？' : ' 隊本輪傳畫將得 0 分，其他隊保留畫作。確定略過？'), () => {
      if (!retryPaint(game, true)) return
      page = 0
      publish()
    })
  })
  click('reveal', () => {
    reveal(game)
    page = 0
    publish()
  })
  function next() {
    const go = (skip) => {
      if (!advance(game, teamCount, drop, skip)) return false
      page = 0
      publish()
      return true
    }
    if (go()) return
    if (game.plan[nextIndex(game)]?.kind !== 'relay') return ask('至少需要兩名玩家。')
    const short = game.teams.filter((t) => t.ids.filter((id) => game.players[id].online).length < 2)
    askAbsent(
      short.map((t) => teamName(t.id)).join('、') +
        ' 隊不足兩人。確定讓這些隊伍本輪傳畫得 0 分？取消可等待回座。',
      () => go(true),
      next,
    )
  }
  function askNext() {
    if (k !== 'rank' || !drop) return next()
    if (connected().length < 2) return ask('至少需要兩名玩家。請先等待回座或取消排除。')
    if (!absent().length) return hostView()
    // A player may reconnect and drop again while the dialog is open.
    // Even with the same names, the selected team count or exclusion may have reset.
    confirmExclusion(
      () => (drop && Number($('#size').value) === teamCount ? next() : hostView()),
      hostView,
      teamCount,
    )
  }
  click('next', askNext)
  click('trim', () => {
    if (!target) return
    ask(
      titleOf(target.kind, game.scoringVersion)[0] +
        ' 將從 ' +
        target.count +
        ' ' + unit + '減到 ' +
        (target.count - 1) +
        ' ' + unit + '。本關尚未開始，總分上限不變。確定縮減？',
      () => {
        if (trimRound(game)) publish()
      },
    )
  })
  function finish() {
    closing = true
    sound.stop()
    clearPhotos()
    clearTimeout(presenceTimer)
    clearCopy(roomKey)
    for (const c of peers.values()) send(c, { phase: 'finished' })
    window.onbeforeunload = null
    setTimeout(() => {
      peer.destroy()
      location.replace('./')
    }, 450)
  }
  click('finish', () => ask('確認關閉房間？關閉後不保存成績，需要紀錄請先從選項下載匿名戰報。', finish))
  if ($('#cinema')) runCinema(s, secondsPlayed)
  else stageGraphics({ ...s, revealMs: auto?.elapsed }, game.duration - time(game), page)
}
function closeRound() {
  recap.sample(game, playedMs())
  if (!seal(game)) {
    if (game.paused !== null) publish()
    return
  }
  const k = game.r.kind
  // Leave a host-controlled break after cards for trimming, relay setup or declaring a double.
  if (['intro', 'offer', 'pact'].includes(k)) reveal(game)
  if (k === 'scene') {
    reveal(game)
    if (!['solo', 'team'].includes(game.r.scene)) advance(game)
    page = 0
  }
  if (['watch', 'first', 'draft', 'paint', 'stake'].includes(k) && game.phase === 'sealed') {
    reveal(game)
    advance(game)
    page = 0
  }
  publish()
}
function playerState(p) {
  const s = screen(game, p.id, save)
  if (s.kind === 'art' && images.has(game.r.id) && s.used === 'focus' && !s.pts && s.phase === 'play') {
    s.focus = pixel(game.r.id, Math.min(7, 1 + Math.floor((game.duration - time(game)) / 2000))).toDataURL(
      'image/jpeg',
      0.82,
    )
  }
  return { ...s, revision }
}
// Coalesce waves of seat changes instead of redrawing and broadcasting a full room per phone.
function presence() {
  if (!presenceTimer && !closing) presenceTimer = setTimeout(publish, 100)
}
function publish() {
  clearTimeout(presenceTimer)
  presenceTimer = null
  if (closing) return
  if (!game) {
    save()
    lobby()
    for (const c of peers.values()) send(c, { phase: 'lobby', count: connected().length })
    return
  }
  if (game.phase === 'play' && !game.r.scene && game.paused === null && !connected().length) pause(game)
  revision++
  recap.sample(game, playedMs())
  save()
  hostView()
  for (const [p, c] of peers) send(c, playerState(p))
}
const recovery = seatRecovery(p => !closing && hosting && seats.has(p) && !p.left && !p.online && !peers.has(p))
function accept(c) {
  let p,
    pairing = false,
    retired = false
  const timeout = setTimeout(() => {
    if (!p) c.close()
  }, 18000)
  const reject = (reason = 'INVALID') => {
    retired = true
    send(c, { phase: 'error', reason })
    setTimeout(() => c.close(), 400)
  }
  function lost() {
    retired = true
    clearTimeout(timeout)
    if (p && peers.get(p) === c) {
      peers.delete(p)
      p.online = false
      recap.presence(game, p, playedMs())
      if (game?.phase === 'play' && !game.r.scene && !connected().length) publish()
      else presence()
    }
  }
  function attach(fresh, heartbeat, recovered = false) {
    clearTimeout(timeout)
    const old = peers.get(p)
    peers.set(p, c)
    if (heartbeat === true) unanswered.set(c, 0)
    p.online = true
    recap.presence(game, p, playedMs())
    recovery.refresh()
    if (old) {
      send(old, { phase: 'replaced' })
      setTimeout(() => old.close(), 400)
    }
    // Persist the new credential before acknowledging the seat.
    if (fresh || recovered) save()
    send(c, {
      phase: 'seat', seat: seats.get(p), probes: true, cheers: true, heartbeat: unanswered.has(c),
      ...(recovered && { gender: p.gender, look: lookOf(p) }),
    })
    if ((fresh || recovered) && game?.r.kind === 'rank') publish()
    else presence()
  }
  c.on('close', lost)
  c.on('data', (msg) => {
    if (closing || retired || !msg || typeof msg !== 'object') return
    if (!p) {
      if (pairing) return
      const recover = msg.kind === 'recover'
      if (
        (!recover && (msg.kind !== 'hello' || !['m', 'f'].includes(msg.gender))) ||
        typeof msg.name !== 'string' ||
        msg.room !== code
      )
        return reject()
      const name = msg.name.normalize('NFC').trim()
      if (!name || name.length > 12 || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name))
        return reject()
      const match = players.find((x) => x.name.toLowerCase() === name.toLowerCase())
      if (match?.left || game?.excluded?.includes(name.toLowerCase())) return reject('REMOVED')
      if (recover) {
        if (!match) return reject('UNAVAILABLE')
        pairing = true
        clearTimeout(timeout)
        return recovery.request(c, match, reason => {
          if (reason === 'DENIED') noteEvent('denied', match.id)
          reject(reason)
        }, () => {
          p = match
          seats.set(p, uuid().replaceAll('-', ''))
          noteEvent('approved', p.id)
          attach(false, true, true)
        })
      }
      if (match && seats.get(match) !== msg.seat) return reject()
      if (!match) {
        const newcomer = { name, gender: msg.gender, look: validLook(msg.look) ? msg.look : (players.length * 25) % looks }
        if (game) {
          const reason = addLatePlayer(game, newcomer)
          if (reason) return reject(reason)
        } else {
          if (players.length >= 40) return reject('FULL')
          players.push(newcomer)
          sound?.joined()
        }
        p = newcomer
        // The first hello can be delivered even if its reply is lost.
        seats.set(p, typeof msg.seat === 'string' && /^[a-f0-9]{32}$/.test(msg.seat) ? msg.seat : uuid())
      } else {
        p = match
        if (!game) p.gender = msg.gender
        if (validLook(msg.look)) p.look = msg.look
      }
      rememberPhoto(p.name, msg.photo)
      return attach(!match, msg.heartbeat)
    }
    if (peers.get(p) !== c || msg.room !== code) return
    if (unanswered.has(c)) unanswered.set(c, 0)
    if (msg.kind === 'alive') return
    if (msg.kind === 'cheer') return showCheer(p, msg.value)
    if (msg.kind === 'probe') {
      const stale = game && msg.revision !== lastSent.get(c)
      if (msg.refresh === true || stale)
        send(c, game ? playerState(p) : { phase: 'lobby', count: connected().length })
      else send(c, { phase: 'pong' })
      return
    }
    if (!game || typeof msg.uid !== 'string' || msg.uid.length > 64) return
    const replayed = game.receipts.has(p.id + ':' + msg.uid)
    const reason = receive(game, p.id, msg),
      ok = reason === null
    if (!replayed && ok) revision++
    if (!replayed && game.receipts.has(p.id + ':' + msg.uid) && (!ok || game.r.kind !== 'draft')) save()
    if (ok && !replayed && game.r.kind === 'draft') {
      closeRound()
      send(c, { phase: 'ack', uid: msg.uid, ok, reason })
      return
    }
    send(c, { phase: 'ack', uid: msg.uid, ok, reason })
    if (!ok || replayed) {
      send(c, playerState(p))
      return
    }
    if (msg.type === 'use') sound.ability()
    // A declared double changes the projector, unlike every other card.
    if (msg.type === 'use' && msg.value === 'double') {
      publish()
      return
    }
    if (p.team >= 0 && game.r.kind !== 'stake')
      for (const [q, channel] of peers) {
        if (q.team === p.team) send(channel, playerState(q))
      }
    else send(c, playerState(p))
    // Peeking teams follow the other teams' picks as they arrive.
    if (msg.type === 'submit' && p.team >= 0)
      for (const [q, channel] of peers)
        if (q.team !== p.team && game.used.get(q.team) === 'peek') send(channel, playerState(q))
    const strip = $('#stage .strip span')
    if (strip && game.phase === 'play') {
      const receipts = screen(game)
      strip.textContent = receiptLabel(receipts)
      if (msg.type === 'submit') {
        const complete = receipts.total > 0 && receipts.received === receipts.total
        if (game.r.kind === 'offer' && !complete) sound.picked()
        else if (game.r.kind !== 'order' || game.r.voiced) sound.sent(complete)
      }
      for (const id of game.answers.keys()) $('#stage [data-who="' + id + '"]')?.classList.add('done')
    }
  })
}
// Opening many new cloud sockets at once can hit the signaling service's rate limit.
function retryDelay(attempt) {
  return Math.round(Math.min(8000, 750 * 2 ** attempt) * (0.8 + Math.random() * 0.5))
}
function watchHost(current) {
  let attempts = 0
  current.on('disconnected', () => {
    if (current !== peer || closing || current.destroyed) return
    if (game?.phase === 'play' && !game.brief && game.paused === null) {
      pause(game)
      publish()
    }
    warning('主持端離線，正在重連，請保留此頁')
    setTimeout(() => {
      if (current === peer && !closing && current.disconnected) current.reconnect()
    }, retryDelay(attempts++))
  })
  current.on('open', () => {
    attempts = 0
    if (current === peer && hosting) warning()
  })
}
async function host(source) {
  pictures = downloads(1, updateMedia)
  audio = downloads(2, updateMedia)
  sound = soundDesk(recall('night-muted') === '1', secondsPlayed, undefined, audio)
  app.innerHTML = '<h2>連線開房中</h2>'
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  code =
    source?.code ||
    Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => chars[n % chars.length]).join('')
  // Acquire before reading a backup. A second tab may have advanced or finished
  // this room since the home screen was rendered.
  if (navigator.locks) {
    try {
      await navigator.locks.request(prefix + code, { ifAvailable: true }, async (lock) => {
        if (!lock) {
          if (source?.key === saves.tab) clearCopy(saves.tab)
          return showError('另一個分頁正在主持，請回到原分頁')
        }
        let release
        const held = new Promise((resolve) => {
          release = resolve
        })
        window.addEventListener('pagehide', release, { once: true })
        if (await startHost(source)) await held
      })
    } catch (e) {
      console.warn(e.name)
      showError('無法啟用主持分頁')
    }
  } else if (source && source.key !== saves.tab) {
    showError('此瀏覽器無法安全接手備份')
  } else await startHost(source)
}
async function startHost(source) {
  let saved
  if (source) {
    roomKey = source.key
    try {
      saved = saves.read(roomKey)
      if (!saved || saved.code !== source.code) return showError('備份已失效')
      // A copied home page can predate opt-in. Re-check under the lock before
      // using its frozen snapshot. Room codes alone do not identify a session.
      if (roomKey === saves.tab) {
        const current = listBackups().find((b) => b.code === code)
        if (current) {
          const latest = saves.read(current.key)
          if (!latest || latest.token !== saved.token) return showError('房號已變更')
          if (!navigator.locks) return showError('此瀏覽器無法安全接手備份')
          roomKey = current.key
          saved = latest
        }
      }
    } catch (e) {
      console.warn(e.name)
      return showError('無法還原房間')
    }
  }
  token = saved?.token || uuid()
  invitation = new URL('./', location.href)
  invitation.searchParams.set('room', code)
  qr = await QRCode.toDataURL(invitation.href, { width: 320, margin: 3 })
  const until = Date.now() + 90000
  function openRoom(attempt) {
    const current = (peer = new Relay(code, token))
    let ready = false,
      failed = false
    const retry = () => {
      if (ready || failed || closing) return
      failed = true
      clearTimeout(limit)
      current.destroy()
      const delay = retryDelay(attempt)
      if (Date.now() + delay >= until) return showError('無法連線，請檢查網路')
      app.innerHTML = '<h2>重新連線中，' + Math.ceil(delay / 1000) + ' 秒後重試</h2>'
      setTimeout(() => openRoom(attempt + 1), delay)
    }
    const limit = setTimeout(retry, Math.min(12000, until - Date.now()))
    current.once('open', () => {
      if (failed) return
      clearTimeout(limit)
      ready = hosting = true
      stayAwake()
      if (saved) {
        ;({ extra, revision, page, pickSize, game } = saved)
        players = saved.players
        players.forEach((p, i) => seats.set(p, saved.seats[i]))
        startAt = performance.now() - saved.elapsed
      }
      if (saved?.recap) recap = sessionLog(saved.recap)
      bank = game ? null : saved?.bank ?? nextBank()
      const sceneIds = game ? game.scoringVersion < 6 ? paintings.map(([id])=>id)
        : game.plan.filter(r=>r.kind==='art' && !r.void).map(r=>r.id)
        : bank.stills.map(r=>r.id)
      for (const id of sceneIds) pictures.add(id, signal => loadScene(id, signal))
      publish()
      pictures.start()
      audio.start()
    })
    current.on('connection', (c) => (ready && !closing ? accept(c) : c.close()))
    current.on('retired', (reason) => {
      clearTimeout(limit)
      closing = true
      sound.stop()
      window.onpagehide = window.onbeforeunload = null
      showError(reason === 4009
        ? '長時間未操作，重新整理回房'
        : '房間已由另一個主持頁接手')
    })
    current.on('disconnected', retry)
    watchHost(current)
  }
  openRoom(0)
  // Actual interaction extends the idle lease. Automatic heartbeats never do.
  let lastInput = 0
  const activity = () => {
    if (hosting && !closing && peer.open && Date.now() - lastInput > 30000) {
      lastInput = Date.now()
      peer.write(['active'])
    }
  }
  document.addEventListener('pointerdown', activity)
  document.addEventListener('keydown', activity)
  window.onbeforeunload = (e) => {
    if (hosting && game?.phase !== 'end') {
      e.preventDefault()
      e.returnValue = true
    }
  }
  window.onpagehide = () => {
    sound.stop()
    save()
    closing = true
    clearTimeout(presenceTimer)
    peer.destroy()
  }
  window.onpageshow = (e) => {
    if (e.persisted) location.reload()
  }
  return true
}
let nick = '',
  look = Math.floor(Math.random() * looks),
  canCheer = false,
  lastCheer = 0,
  gender = '',
  state,
  draft,
  at = 0,
  pending,
  ackTimer,
  feedback = '',
  mediaLevel = -1
function setLang() {
  en = !en
  remember('night-lang', en ? 'en' : 'zh')
  if (state) drawMobile()
  else joinForm()
}
// Safari shrinks the visual viewport when its keyboard covers the layout viewport.
function fitKeyboard() {
  const v = window.visualViewport
  const inset = v && v.scale === 1 ? Math.max(0, innerHeight - v.height - v.offsetTop) : 0
  document.documentElement.style.setProperty('--keyboard', inset + 'px')
}
window.visualViewport?.addEventListener('resize', fitKeyboard)
window.visualViewport?.addEventListener('scroll', fitKeyboard)
function frame(inner, entrance = false) {
  document.documentElement.lang = en ? 'en' : 'zh-Hant'
  app.innerHTML =
    '<aside id="player"><header>' +
    (entrance ? campus : mark) +
    '<time></time>' +
    button('rules', tr('玩法', 'Rules')) +
    button('language', tr('English', '繁中')) +
    '</header>' +
    (entrance ? '<div class="poster"><div>' + titleBlock + '</div>' + art + '</div>' : '') +
    inner +
    '</aside>'
  click('rules', () => {
    const kind = state?.scoringVersion >= 6 && state.scene === 'podium' ? 'end' : state?.nextChapter ? 'board' : scenes[state?.scene]?.chapter ?? state?.kind
    showRules(kind, en, false, state?.kind ? state.scoringVersion || 1 : 11, titleOf(state?.nextChapter, state?.scoringVersion), state?.midway)
  })
  click('language', setLang)
}
function joinForm() {
  nick = nick || recall('night-name-' + code) || ''
  gender = gender || recall('night-gender-' + code) || ''
  if (validLook(Number(recall('night-look') ?? NaN))) look = Number(recall('night-look'))
  frame(
    '<form class="check-in"><div class="identity"><label>' +
      tr('房號', 'Room code') +
      '<input name="room" required maxlength="6" value="' +
      code +
      '" autocomplete="off"></label><label>' +
      tr('暱稱', 'Nickname') +
      '<input name="nick" maxlength="12" required autocomplete="off"></label><label>' +
      tr('性別（分隊用）', 'Gender for team balance') +
      '<select name="gender" required><option value="">' +
      tr('請選擇', 'Choose') +
      '</option><option value="m">' +
      tr('男', 'Male') +
      '</option><option value="f">' +
      tr('女', 'Female') +
      '</option></select></label></div><button class="cta">' +
      tr('加入房間', 'Join room') + '</button>' +
      button('recover', tr('取回原座位', 'Recover my seat')) +
      '<p class="note">' + tr('掉線？先用原分頁加入。換裝置請填原房號和暱稱，再取回原座位。', 'Reconnect in the original tab. On a new device enter your room and nickname to recover your seat.') + '</p>' +
      '<div class="pick-look"><i id="face" class="named face"' + face(look) + '></i>' +
      button('nextAnimal', tr('換動物', 'Animal')) + button('nextColor', tr('換顏色', 'Colour')) + '</div>' +
      '<div class="photo-choice"><input hidden id="selfie" data-photo type="file" accept="image/*" capture="user">' +
      '<input hidden id="album" data-photo type="file" accept="image/*">' +
      '<button type="button" data-pick="selfie">' + tr('拍照', 'Camera') + '</button>' +
      '<button type="button" data-pick="album">' + tr('選擇照片', 'Photo library') + '</button></div>' +
      '<p class="note">' + tr('頭貼會投影給全場看。也可以用動物。', 'Your photo appears on the big screen. Animals work too.') + '</p>' +
      '</form>',
    true,
  )
  const f = $('form')
  pickPhoto(f, en, warning)
  f.nick.value = nick
  const turnLook = (animal, colour) => {
    clearPhotos()
    f.classList.remove('has-photo')
    const n = animals.length
    look = ((look + animal) % n) + n * ((Math.floor(look / n) + colour) % colors.length)
    remember('night-look', String(look))
    $('#face').outerHTML = '<i id="face" class="named face"' + face(look) + '></i>'
  }
  click('nextAnimal', () => turnLook(1, 0))
  click('nextColor', () => turnLook(0, 1))
  f.gender.value = gender
  f.nick.oninput = () => (nick = f.nick.value)
  f.gender.onchange = () => (gender = f.gender.value)
  f.room.oninput = () => {
    code = clean(f.room.value)
    f.room.value = code
  }
  function join(recover) {
    nick = f.nick.value.normalize('NFC').trim()
    code = clean(f.room.value)
    gender = f.gender.value
    if (!nick || code.length !== 6) return warning(tr('請檢查房號和暱稱', 'Check your code and nickname'))
    url.searchParams.set('room', code)
    history.replaceState(null, '', url)
    connect(recover)
  }
  click('recover', () => join(true))
  f.onsubmit = e => {
    e.preventDefault()
    join(false)
  }
}
const reasons = {
  WRONG_PHASE: ['本階段已關閉或暫停', 'Phase closed or paused'],
  LATE: ['時間已到', 'Time is up'],
  FORBIDDEN: ['請確認作答者或可用能力', 'Check whose turn it is and available cards'],
  DUPLICATE: ['已收過這次送件', 'Submission already received'],
  OFFLINE: ['請重新連線', 'Reconnect to continue'],
  FULL: ['房間已滿（40 人）', 'Room full (40 players)'],
  INVALID: ['請檢查所選答案', 'Check your answer'],
}
let reconnect,
  readyToSend = false,
  lastReply = Infinity
function sendToHost(message) {
  // WebKit can run an overdue probe before dispatching close on wake. Once the
  // host may have retired this seat's channel, rejoin before sending anything.
  const now = performance.now()
  if (!link?.open || now - lastReply >= heartbeatMs * missedLimit) {
    reconnect()
    return false
  }
  if (lastReply !== Infinity) lastReply = now
  send(link, message)
  return true
}
function connect(recover = false) {
  state = pending = draft = undefined
  feedback = ''
  warning()
  app.innerHTML = '<h2>' + tr('連線中', 'Connecting') + ' · ' + code + '</h2>'
  // Notify the host before WebKit tears down the page. Never retire a background or cached tab.
  window.onpagehide = (event) => {
    if (!event.persisted && link?.open) peer.destroy()
  }
  const key = 'night-seat-' + code + '-' + nick.toLowerCase()
  const recoverSeat = recover || !!recall(key)
  let seat = recall(key) || uuid().replaceAll('-', '')
  // The host may already have reserved this seat when the first reply is lost.
  if (!recover) remember(key, seat)
  let finished = false,
    returning = false,
    attempt = 0,
    failedOffers = 0,
    socketRetries = 0,
    until = Date.now() + 90000
  function dial() {
    if (finished) return
    // A host refresh closes routes, but the phones can still have healthy sockets.
    if (!peer?.open || peer.destroyed || peer.disconnected) {
      peer?.destroy()
      peer = new Relay(code)
    }
    const current = peer
    let dropped = false,
      joined = false,
      health,
      first = true
    const stop = (reuse = false) => {
      dropped = true
      readyToSend = false
      health?.stop()
      clearTimeout(limit)
      clearTimeout(ackTimer)
      current.off('disconnected', retry)
      if (reuse) link?.close()
      else current.destroy()
    }
    let pairing = false
    const quit = (message, offerRecovery = false) => {
      clearPhotos()
      finished = true
      stop()
      warning()
      if (message) showError(message, offerRecovery)
    }
    const retry = (error) => {
      if (dropped || finished) return
      if (pairing) return quit(tr('配對連線中斷，請重新申請', 'Connection lost. Request a new code.'), true)
      // A closed seat or an explicit away reply can happen
      // while the host was away. Neither counts against the current socket.
      if (joined || error?.type === 'peer-unavailable') failedOffers = 0
      else failedOffers++
      const reuse = current.open && !current.disconnected && failedOffers < 2
      stop(reuse)
      if (!until) until = Date.now() + 180000
      // Keep the first three rejoin offers staggered around one second.
      // Only a real socket replacement advances the cloud backoff.
      const delay = reuse
        ? retryDelay(returning ? Math.max(0, attempt - 2) : attempt)
        : retryDelay(socketRetries++)
      if (!reuse) failedOffers = 0
      attempt++
      if (Date.now() + delay >= until)
        return quit(
          tr('連線逾時。確認房間仍開放，再用行動網路或 Wi-Fi 重試。', 'Timed out. Check the room and retry on mobile data or Wi-Fi.'),
        )
      warning(
        tr('連線中斷，保留本頁自動重試', 'Connection lost. Retrying automatically') +
          ' · ' +
          Math.ceil(delay / 1000) +
          's',
      )
      setTimeout(dial, delay)
    }
    reconnect = retry
    // Fail fast only on a warm rejoin with no open channel. Allow a full
    // handshake for initial joins, slow networks and replacement sockets.
    const quick = returning && current.open && attempt <= 2
    let limit = setTimeout(retry, Math.min(quick ? 4000 : 15000, until - Date.now()))
    current.on('disconnected', retry)
    function offer() {
      if (dropped) return
      const c = (link = current.connect())
      if (!c) return retry()
      c.on('open', () => {
        if (dropped) return
        if (quick) {
          clearTimeout(limit)
          limit = setTimeout(retry, Math.min(15000, until - Date.now()))
        }
        if (recover) send(c, { kind: 'recover', name: nick, room: code })
        else send(c, { kind: 'hello', name: nick, gender, look, photo: portrait()?.src, room: code, seat, heartbeat: true })
      })
      c.on('error', retry)
      c.on('close', retry)
      c.on('data', (s) => {
        if (dropped || finished || !s || typeof s !== 'object') return
        if (recover && s.phase === 'pairing' && !pairing && /^\d{6}$/.test(s.digits)) {
          pairing = true
          clearTimeout(limit)
          limit = setTimeout(() => quit(tr('配對碼已過期，請重新申請', 'Code expired. Request a new one.'), true), s.ttl + 1500)
          app.innerHTML = '<section class="pairing"><h2>' + esc(nick) + '</h2><p>' +
            tr('請當面向主持人出示配對碼', 'Show this code to the host in person.') +
            '</p><strong id="pairCode">' + esc(s.digits) + '</strong><p>' +
            tr('等待主持人核准 · 90 秒內有效，請留在此頁。', 'Awaiting host approval. Keep this page open for up to 90 seconds.') +
            '</p>' + button('cancelPair', tr('取消申請', 'Cancel request')) + '</section>'
          click('cancelPair', () => { quit(); joinForm() })
          return
        }
        if (s.phase === 'replaced') return quit(tr('已從另一個分頁回座', 'Seat moved to another tab'))
        if (s.phase === 'error' && s.reason === 'FULL') return quit(reasons.FULL[+en])
        if (s.phase === 'error' && s.reason === 'LOCKED')
          return quit(tr('已確認分隊，無法加入新玩家', 'Teams are locked. New players can no longer join.'))
        if (s.phase === 'removed' || (s.phase === 'error' && s.reason === 'REMOVED'))
          return quit(tr('這個座位已被排除，無法回座', 'This seat was removed from the game.'))
        if (s.phase === 'error' && recover) {
          if (s.reason === 'BUSY') return quit(tr('申請過於頻繁，請稍候一分鐘', 'Too many requests. Wait one minute.'), true)
          if (s.reason === 'DENIED') return quit(tr('主持人已拒絕回座', 'The host declined your request.'), true)
          if (s.reason === 'EXPIRED') return quit(tr('配對碼已過期，請重新申請', 'Code expired. Request a new one.'), true)
          return quit(tr('請確認原暱稱，並等原座位離線後再申請', 'Check your nickname and wait for the original seat to go offline.'), true)
        }
        if (s.phase === 'error')
          return quit(tr('請檢查暱稱是否重複。新玩家請改名，原玩家請用原分頁或取回原座位。', 'Name may be taken. Pick another name or recover your original seat.'), true)
        if (s.phase === 'seat' && typeof s.seat === 'string') {
          if (joined) return
          if (recover) {
            recover = pairing = false
            gender = s.gender
            look = s.look
            clearTimeout(limit)
            until = Date.now() + 90000
            limit = setTimeout(retry, 15000)
          }
          joined = true
          canCheer = s.cheers === true
          lastReply = s.heartbeat === true ? performance.now() : Infinity
          if (s.probes)
            health = watchChannel((refresh) => {
              if (!dropped) sendToHost({ kind: 'probe', room: code, refresh, revision: state?.revision })
            }, retry)
          seat = s.seat
          remember(key, seat)
          remember('night-name-' + code, nick)
          remember('night-gender-' + code, gender)
          remember('night-look', String(look))
          return
        }
        if (!joined) return
        if (s.phase === 'ping') return sendToHost({ kind: 'alive', room: code })
        health?.received()
        if (s.phase === 'pong') return
        if (s.phase === 'finished') {
          for (const k of [key, 'night-name-' + code, 'night-gender-' + code]) remember(k, null)
          quit()
          return
        }
        if (s.phase === 'ack') {
          if (pending?.uid === s.uid) {
            pending = null
            clearTimeout(ackTimer)
            feedback = s.ok
              ? ''
              : (Object.hasOwn(reasons, s.reason) ? reasons[s.reason] : reasons.INVALID)[+en]
          }
          return
        }
        const lobby = s.phase === 'lobby' && Number.isInteger(s.count) && s.count >= 1 && s.count <= 40
        if (
          !lobby &&
          (!['play', 'retry', 'sealed', 'result', 'end'].includes(s.phase) ||
            !Number.isSafeInteger(s.seq) ||
            !Number.isSafeInteger(s.revision) ||
            s.revision < state?.revision)
        )
          return
        clearTimeout(limit)
        if (!readyToSend) {
          if (returning || recoverSeat) {
            const notice = document.createElement('div')
            notice.className = 'restored'
            notice.setAttribute('role', 'status')
            notice.textContent = tr('已恢復連線 · 已回到原座位', 'Connected · Seat restored')
            document.body.append(notice)
            setTimeout(() => notice.remove(), 2800)
          }
          returning = true
          until = attempt = failedOffers = socketRetries = 0
          warning()
          readyToSend = true
          stayAwake()
        }
        const changed = s.seq !== state?.seq || s.phase !== state?.phase || !!s.brief !== !!state?.brief || !!s.explain !== !!state?.explain || s.example !== state?.example
        if (changed) {
          if (state && !lobby) $('dialog.rules')?.close()
          pending = null
          clearTimeout(ackTimer)
          feedback = ''
          draft = { selection: [], number: '', lines: [], items: [] }
          window.scrollTo(0, 0)
        } else if (s.used !== state.used || s.disabled?.length !== state.disabled?.length)
          draft.selection = []
        at = performance.now()
        const wasPaused = state?.paused
        // A seat change elsewhere must not replace a focused input or a canvas mid-stroke.
        const keepEditor =
          !changed &&
          !first &&
          !pending &&
          !wasPaused &&
          !s.paused &&
          state.can &&
          s.can &&
          !state.done &&
          !s.done &&
          s.used === state.used &&
          (!!$('#guessText') || (s.kind === 'cube' && $('#value')) || (s.kind === 'paint' && !s.image && $('#undo')))
        const spent = !changed && !first && !state.used && s.used && s.kind === 'art'
        state = s
        if (s.paused) clearTimeout(ackTimer)
        else if (pending && (first || wasPaused)) deliver()
        first = false
        if (!keepEditor) drawMobile()
        if (spent) $('#player .spent')?.classList.add('consume')
      })
    }
    if (current.open) offer()
    else current.once('open', offer)
  }
  // Stagger QR joins even if thirty players tap at the same moment.
  setTimeout(dial, Math.random() * 450)
}
function buzz(pattern) {
  // iPhones have no vibration API. Browsers may also refuse it.
  try {
    navigator.vibrate?.(pattern)
  } catch (e) {
    console.warn(e.name)
  }
}
let awake
async function stayAwake() {
  if (!navigator.wakeLock || document.hidden || (awake && !awake.released)) return
  try {
    awake = await navigator.wakeLock.request('screen')
  } catch (e) {
    // Low battery or browser policy. The game does not depend on it.
    console.warn(e.name)
  }
}
document.addEventListener('visibilitychange', () => {
  if (hosting || readyToSend) stayAwake()
})
async function saveReport(s) {
  const f = s.final, canvas = document.createElement('canvas')
  drawReport(canvas, {
    photo: portrait(), look: s.mine.look, name: s.mine.name, rank: f.rank, total: s.players.length, score: s.mine.score, en,
    team: s.teams.length > 1 ? teamName(s.mine.team) : '',
    title: award(f.chapters)[+en],
    rows: f.chapters.map(([k, n, max]) => [titleOf({ port: 'first', guess: 'paint' }[k] ?? k, s.scoringVersion)[+en], n, max]),
  })
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) return warning(tr('這支手機無法產生圖片，請直接截圖。', 'Could not make an image. Take a screenshot instead.'))
  const file = new File([blob], 'chosen-night.png', { type: 'image/png' })
  try {
    if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] })
  } catch (e) {
    // Closing the share sheet is a choice, not a failure.
    if (e.name === 'AbortError') return
    console.warn(e.name)
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
function transmit(type, value) {
  if (pending) return
  pending = { seq: state.seq, room: code, type, value, uid: uuid() }
  deliver()
  drawMobile()
}
function deliver(attempt = 0) {
  clearTimeout(ackTimer)
  if (!pending || !readyToSend || state.paused) return
  if (attempt >= 3) return reconnect()
  if (!sendToHost(pending)) return
  ackTimer = setTimeout(() => deliver(attempt + 1), 2500)
}
// Only when there is nothing to answer, so a stray tap never competes with a submission.
const answering = (html) => /id="(?:submit|freeze|value)"/.test(html)
function bindCheers() {
  for (const b of document.querySelectorAll('[data-cheer]'))
    b.onclick = () => {
      const now = performance.now()
      if (now - lastCheer < 400 || !readyToSend) return
      lastCheer = now
      sendToHost({ kind: 'cheer', room: code, value: Number(b.dataset.cheer) })
      buzz(12)
    }
}
function drawMobile() {
  if (state.phase === 'lobby') {
    frame(
      '<form class="arrived"><p class="checked">' + tr('已加入 · 等待主持人開始', 'Joined · Waiting for host') + '</p><h2 class="named"' + face(look) + '>' +
        esc(nick) +
        '</h2><div id="lobby">' +
        code +
        ' · ' +
        state.count +
        ' ' +
        tr('人已加入', 'joined') +
        '</div><p class="hold" data-icon="wait">' +
        tr('個人戰後組隊，最後一起玩你畫我猜。留在這頁等開場！', 'Play solo, then team up for a drawing relay. Stay here for the start!') +
        '</p>' + (canCheer ? cheerBar : '') + '</form>',
      true,
    )
    showPhotos(app, nick)
    bindCheers()
    return
  }
  const s = state
  const was = $('form[data-seq]')?.dataset
  const turn = s.can && !s.done && !s.paused && !pending && s.phase === 'play'
  const content =
    pending && !s.paused
      ? '<p class="hold" data-icon="wait">' +
        (readyToSend
          ? tr('等待收件確認…', 'Waiting for receipt…')
          : tr('連回後自動送出', 'Will send on reconnect')) +
        '</p>'
      : mobile(s, en, draft)
  frame(
    '<form data-seq="' +
      s.seq +
      '" data-phase="' +
      esc(s.phase) +
      '" data-kind="' +
      esc(s.kind) +
      '" data-brief="' +
      !!s.brief +
      '">' +
      content +
      '<p id="feedback" role="alert">' +
      esc(feedback) +
      '</p>' + (canCheer && !s.paused && !pending && !answering(content) ? cheerBar : '') + '</form>',
  )
  showPhotos(app, s.mine?.name)
  // Examples are view-only. A cube canvas must never become a drawing pad.
  if (s.example) {
    const sample = $('#player .walkthrough canvas')
    if (sample) exampleCubes(sample, s.example, 3200)
    return
  }
  bindCheers()
  const form = $('form')
  const fresh = was?.seq !== String(s.seq) || was?.phase !== s.phase || was?.brief !== String(!!s.brief)
  if (fresh) form.classList.add('enter')
  if (turn && $('#submit')) form.classList.add('turn')
  if (fresh && form.querySelector('.yours')) form.classList.add('taking-turn')
  if (fresh && was && !s.paused) {
    if (turn && $('#submit')) buzz(60)
    else if (s.phase === 'result' && !s.void && s.gain != null) buzz(s.gain > 0 ? [40, 60, 90] : 25)
  }
  if (s.focus && $('#focus') && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s.focus))
    $('#focus').src = s.focus
  click('keep', () => saveReport(s))
  click('untrap', () => {
    draft.trap = false
    draft.selection = []
    drawMobile()
  })
  for (const el of document.querySelectorAll('[data-use]')) el.onclick = () => transmit('use', el.dataset.use)
  click('freeze', () => transmit('lock', null))
  if (s.kind === 'order') {
    if (turn && $('#submit')) bindOrder(form, draft.selection, en, value => transmit('submit', value))
    else form.onsubmit = e => e.preventDefault()
    return
  }
  const multi = s.kind === 'memory' && s.mode === 3
  const opt = [...document.querySelectorAll('[data-i]')]
  function update() {
    for (const el of opt)
      el.setAttribute('aria-pressed', String(draft.selection.includes(draft.items[Number(el.dataset.i)].v)))
    if ($('#order')) $('#order').textContent = draft.selection.map((i) => icons[i][+en]).join(' → ')
    if (s.kind === 'offer') form.classList.toggle('picked', draft.selection.length > 0)
    if (opt.length) {
      const submit = $('#submit')
      submit.disabled = draft.selection.length !== (multi ? 3 : 1)
      if (s.options || ['first', 'port'].includes(s.kind)) {
        const chosen = opt.find((el) => el.getAttribute('aria-pressed') === 'true')
        submit.textContent = chosen
          ? (s.kind === 'port'
            ? chosen.classList.contains('saved-zone') ? tr('確認留在 ', 'Stay in ') : tr('確認改到 ', 'Switch to ')
            : tr('確認送出 ', 'Submit ')) + chosen.querySelector('b').textContent
          : s.kind === 'port' ? tr('留在原區不用按', 'Do nothing to stay') : tr('先點選一項', 'Choose an option')
      }
    }
  }
  for (const el of opt)
    el.onclick = () => {
      const v = draft.items[Number(el.dataset.i)].v
      if (v === 'trap') {
        // Trap needs a second pick: whom to aim at.
        draft.trap = true
        draft.selection = []
        return drawMobile()
      }
      if (!multi) draft.selection = [v]
      else if (draft.selection.includes(v)) draft.selection = draft.selection.filter((x) => x !== v)
      else if (draft.selection.length < 3) draft.selection.push(v)
      update()
    }
  update()
  const guess = $('#guessText')
  if (guess) {
    guess.oninput = () => {
      draft.guess = guess.value
      $('#submit').disabled = !guess.value.trim()
    }
    guess.oninput()
  }
  if ($('#value')) $('#value').oninput = (e) => (draft.number = e.target.value)
  for (const b of document.querySelectorAll('[data-step]'))
    b.onclick = () => {
      const n = Math.min(99, Math.max(0, Number($('#value').value || 0) + Number(b.dataset.step)))
      $('#value').value = draft.number = String(n)
    }
  if ($('canvas')) {
    if (s.image) picture($('canvas'), s.image, false, s.scoringVersion >= 6)
    else {
      picture($('canvas'), draft.lines, true, s.scoringVersion >= 6, draft)
      $('#submit').disabled = !draft.lines.length
    }
  }
  $('form').onsubmit = (e) => {
    e.preventDefault()
    if (!$('#submit') || $('#submit').disabled) return
    // The phone keeps its own receipt. Never broadcast a private choice.
    const selected = form.querySelector('.option[aria-pressed=true]')
    draft.receipt = guess ? guess.value.trim() : s.kind === 'cube' ? $('#value').value :
      selected && !multi ? selected.innerText.trim().replace(/\s+/g, ' ') : ''
    transmit(
      'submit',
      guess ? guess.value.trim() : s.kind === 'paint'
        ? draft.lines
        : s.kind === 'cube'
          ? Number($('#value').value)
          : multi
            ? draft.selection
            : draft.selection[0],
    )
  }
}
function tick() {
  const now = performance.now()
  if (closing) return
  if (hosting && now >= nextClock) {
    nextClock = now + heartbeatMs
    for (const c of peers.values()) {
      const missed = unanswered.get(c)
      if (!c.open || missed >= missedLimit) {
        c.close()
      } else if (missed !== undefined) {
        // Count actual unanswered checks, not elapsed time across host sleep. Old phones never opt in.
        unanswered.set(c, missed + 1)
        send(c, { phase: 'ping' })
      }
    }
    if (expired()) {
      save()
      if (!game) lobby()
    } else if (game?.phase === 'play' && game.paused === null) {
      try {
        saves.tick(roomKey, code, revision, game.seq, time(game))
      } catch (e) {
        console.warn(e.name)
        save()
      }
    }
  }
  if (game) {
    if (runAuto(now)) return
    if (game.phase === 'play' && game.paused === null && relayComplete(game)) {
      if (startHandoff(game)) publish()
      const strip = $('#stage .strip span')
      if (strip) strip.textContent = '全隊已交齊 · ' + Math.ceil(time(game)/1000) + ' 秒後' + (game.r.kind === 'guess' ? '收題' : '換棒')
    }
    if (game.phase === 'play' && game.paused === null && time(game) <= 0) {
      closeRound()
      return
    }
    const left = time(game),
      ms = game.duration - left,
      locking = game.r.kind === 'art' && !(game.scoringVersion >= 3)
    if (menuOpen && $('#elapsed')) {
      const timed = game.scoringVersion >= 7
      const seconds = remainingSeconds(game, pickSize, drop, page) - (timed && auto ? auto.elapsed / 1000 : 0)
      $('#elapsed').textContent =
        '已用 ' +
        Math.floor((now - startAt) / 60000) +
        ' 分 · 餘約 ' +
        Math.max(0, Math.ceil(seconds / 60)) +
        (timed ? ' 分（含講解與回放）' : ' 分（不含講解）')
    }
    if ($('#stage time')) {
      const seconds = locking && left > 5000 ? left - 5000 : left
      $('#stage time').classList.toggle('closing-time', game.phase === 'play' && seconds <= 10000)
      $('#stage time').classList.toggle('urgent', game.phase === 'play' && seconds <= 5000)
      $('#stage time').textContent = game.phase === 'play' && !game.brief ? String(Math.ceil(seconds / 1000)) : ''
      $('#stage').style.setProperty('--left', game.phase === 'play' && !game.brief ? Math.max(0, left / game.duration).toFixed(4) : 0)
    }
    if (locking && left <= 5000 && $('#pts')) $('#pts').textContent = '鎖定截止'
    // The sample pile keeps turning while the host explains.
    if (game.brief && game.r.kind === 'cube') stageGraphics({ kind: 'cube', brief: true, phase: 'play', example: game.example, revealMs: auto?.elapsed }, now)
    if (game.paused !== null) return
    if (game.scoringVersion >= 6 && game.phase === 'play' && game.r.kind === 'bible' &&
        lastClue !== game.seq + ':' + (stageOf(ms) + 1)) return publish()
    if (auto && game.r.kind === 'cube' && game.phase === 'result' && !game.void) {
      const level = Math.floor((auto.elapsed - 1200) / 1000)
      if (level >= 0 && level < Math.max(...game.r.heights) && auto.level !== level) {
        auto.level = level
        sound.glass(460 + 95 * level)
      }
    }
    sound.tick(left)
    if (!game.r.scene && ['intro', 'cube', 'art'].includes(game.r.kind)) stageGraphics({ ...screen(game), revealMs: auto?.elapsed }, ms, page)
    if (game.r.kind === 'art' && game.phase === 'play' && Math.floor(ms / 2000) !== mediaLevel) {
      mediaLevel = Math.floor(ms / 2000)
      for (const [p, c] of peers)
        if (game.used.get(p.team) === 'focus' && !game.locks.has(p.team)) send(c, playerState(p))
    }
  } else if (state?.phase === 'play' && !state.paused) {
    const ms = now - at,
      left = state.left - ms,
      elapsed = state.duration - left
    if (state.kind === 'paint' && state.image && elapsed >= state.viewUntil) {
      delete state.image
      drawMobile()
    }
    if ($('#caption')) {
      const text = scenes[state.scene]?.lines.findLast(([at]) => elapsed >= at * 1000)?.[2] ?? ''
      if ($('#caption').textContent !== text) $('#caption').textContent = text
    }
    let remaining = left
    const tier = Math.min(7, Math.max(0, Math.floor(elapsed / 2000)))
    const pts = (state.artGains?.[tier] ?? 100 - tier * 10) + tr(' 分', ' pts')
    if (state.kind === 'art' && !(state.scoringVersion >= 3))
      remaining = state.pts ? state.answerLeft - ms : left - 5000
    else if (state.kind === 'art' && $('#submit')) $('#submit').textContent = (state.scoringVersion >= 10 ? tr('送出 · 最高 ', 'Submit · Up to ') : state.artGains ? tr('送出 · 答對可得 ', 'Submit · Worth ') : tr('送出 ', 'Submit ')) + pts
    if (state.worth && state.kind === 'art' && $('#player .prize b') && state.artGains) {
      $('#player .prize b').textContent = state.artGains[tier]
    }
    if (state.kind === 'art' && elapsed >= 14000) {
      const focus = $('[data-use=focus]')
      if (focus) focus.disabled = true
      const windowLabel = $('#focus-window')
      if (windowLabel && !windowLabel.dataset.closed) {
        windowLabel.dataset.closed = '1'
        windowLabel.textContent = tr(' · 本題使用時間已過', ' · Too late this round')
      }
    }
    if ($('#freeze')) {
      $('#freeze').textContent = tr('鎖定 ', 'Lock ') + pts
      $('#freeze').disabled = remaining <= 0
    }
    const clock = $('#player .cube-clock')
    if (clock && clock.textContent !== cubeClock(elapsed, en)) {
      clock.textContent = cubeClock(elapsed, en)
      clock.classList.toggle('urgent', elapsed >= cubeMaskAt - 3000 && elapsed < cubeMaskAt)
    }
    const timer = $('dialog.rules time')
    if (timer) timer.textContent = Math.max(0, Math.ceil(remaining / 1000)) + tr(' 秒', 's')
    if (state.scoringVersion >= 6 && state.kind === 'paint' && remaining > 0 && remaining < 1500 &&
        !pending && !draft.autoSent && draft.lines.length && $('#undo') && !$('#submit').disabled) {
      draft.autoSent = true
      transmit('submit', draft.lines)
    }
    if (remaining <= 0 && $('#submit')) $('#submit').disabled = true
    if ($('#player time')) {
      $('#player time').classList.toggle('closing-time', remaining <= 10000)
      $('#player time').classList.toggle('urgent', remaining <= 5000)
      $('#player time').textContent = String(Math.max(0, Math.ceil(remaining / 1000)))
      $('#player').style.setProperty('--left', Math.max(0, Math.min(1, left / state.duration)).toFixed(4))
    }
  }
}
setInterval(tick, 80)
document.addEventListener('click', () => sound?.unlock(), true)
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menuOpen && !$('dialog[open]')) return showMenu(false, true)
  if (
    !game ||
    $('dialog[open]') ||
    e.repeat ||
    e.target.matches('input,select,textarea') ||
    (e.key === ' ' && e.target.matches('button'))
  )
    return
  if (e.key === 'Escape' && showInvite) toggleInvite()
  if (e.key.toLowerCase() === 'p') ($('#holdAuto') || $('#pause'))?.click()
  if (e.key === ' ') {
    e.preventDefault()
    ;($('#next') || $('#reveal') || $('#open') || $('#close'))?.click()
  }
})
function listBackups() {
  try {
    return saves.list()
  } catch (e) {
    console.warn(e.name)
    return []
  }
}
async function enter() {
  const backups = listBackups()
  let saved
  try {
    saved = saves.current()
    // A duplicated tab inherits a frozen sessionStorage. Discard only its copy
    // while the original host owns the lock, even if Resume is never clicked.
    if (saved?.key === saves.tab && navigator.locks) {
      const id = prefix + saved.code
      const locks = await navigator.locks.query()
      if (locks.held.some((lock) => lock.name === id)) {
        clearCopy(saves.tab)
        saved = null
        warning('另一個分頁正在主持，請回到原分頁')
      }
    }
  } catch (e) {
    console.warn(e.name)
    warning('房間暫存無法讀取')
  }
  if (code) return joinForm()
  if (saved && performance.getEntriesByType('navigation')[0]?.type === 'reload') host(saved)
  else if (!saved && innerWidth < 760) joinForm()
  else home(saved, backups)
}
enter()
