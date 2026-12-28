import { Peer } from 'peerjs'
import QRCode from 'qrcode'
import {
  create,
  advance,
  replayIntro,
  changeSender,
  receive,
  pause,
  seal,
  reveal,
  screen,
  retryPaint,
  time,
} from './engine.js'
import { privatePack, art as paintings } from './deck.js'
import { sizes } from './draft.js'
import { prepare, picture, pixel } from './graphics.js'
import { $, esc, art, mark, board, mobile, stageGraphics, pageCount, icons } from './views.js'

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
  seats = new Map(),
  players = []
const connected = () => players.filter((p) => p.online)
const send = (c, data) => {
  if (c?.open) c.send(data)
}
const button = (id, text, disabled = false) =>
  '<button type="button" id="' + id + '" ' + (disabled ? 'disabled' : '') + '>' + esc(text) + '</button>'
const click = (id, f) => {
  const b = $('#' + id)
  if (b) b.onclick = f
}
function warning(s = '') {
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
    warning('分頁儲存不可用，重整可能無法回座 · Storage unavailable. Stay on this page.')
  }
}
let en = recall('night-lang') === 'en'
const tr = (zh, english) => (en ? english : zh)
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  )
}
function showError(msg) {
  app.innerHTML =
    '<section><h2>' + esc(msg) + '</h2>' + button('again', tr('重新連線', 'Reconnect')) + '</section>'
  click('again', () => location.reload())
}
function home() {
  app.innerHTML =
    '<article class="home" id="stage"><div class="poster"><div><span class="brand">Campus Fellowship</span><section><h1>天選之夜</h1><div class="wordmark">THE CHOSEN NIGHT</div></section><div class="actions">' +
    button('host', '主持開房 · Host') +
    button('join', '加入房間 · Join') +
    '</div></div>' +
    art +
    '</div></article>'
  click('host', () => host())
  click('join', joinForm)
}
function shell(body, footer) {
  app.innerHTML = '<article id="stage">' + body + '</article><footer>' + footer + '</footer>'
}
function lobby() {
  const n = connected().length
  shell(
    '<div class="poster"><div>' +
      mark +
      '<section><h1>天選之夜</h1><div class="wordmark">THE CHOSEN NIGHT</div></section><div class="join"><a target="_blank" rel="noopener" href="' +
      esc(invitation) +
      '"><small>掃碼加入 · Scan to join</small><br><code><strong>' +
      code +
      '</strong></code><br>' +
      n +
      ' 人已加入 / 40</a><img alt="QR" class="qr" src="' +
      qr +
      '"></div></div>' +
      art +
      '</div>',
    '<span>重整將結束房間 · Keep this tab open　' +
      (n < 8 ? '小場試玩 · 同隊' : '個人戰後選秀') +
      '</span>' +
      button('pack', '私人題包 ' + extra.length) +
      '<input type="file" id="file" accept=".json" hidden>' +
      button('full', '全螢幕') +
      button('start', '開始 · Start', n < 2 || loading),
  )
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
      warning()
    } catch (err) {
      warning('題包未採用，請檢查格式與欄位。')
    } finally {
      loading = false
      if (!game) lobby()
    }
  }
  click('full', fullscreen)
  click('start', () => {
    if (n < 2 || game || loading) return
    for (const p of players.filter((p) => !p.online)) {
      players.splice(players.indexOf(p), 1)
      seats.delete(p)
    }
    game = create(players, extra)
    startAt = performance.now()
    publish()
  })
}
let page = 0,
  revision = 0,
  startAt = 0,
  loading = false,
  pickSize = 0,
  drop = false
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch((e) => warning(e.message))
  else if (app.requestFullscreen)
    app.requestFullscreen().catch(() => warning('無法進入全螢幕，請用瀏覽器全螢幕功能。'))
}
function hostView() {
  const s = screen(game),
    k = s.kind,
    playing = s.phase === 'play'
  const count = pageCount(s)
  page = Math.min(page, count - 1)
  const n = drop ? s.online : s.present
  let options = ''
  if (k === 'rank') {
    const ks = sizes(n)
    if (!ks.includes(pickSize)) pickSize = ks[0]
    options =
      '<select id="size" aria-label="隊數">' +
      ks
        .map(
          (i) =>
            '<option value="' +
            i +
            '" ' +
            (pickSize === i ? 'selected' : '') +
            '>' +
            i +
            ' 隊 · ' +
            Math.floor(n / i) +
            '–' +
            Math.ceil(n / i) +
            '人</option>',
        )
        .join('') +
      '</select>'
    if (s.minority < pickSize) options += '<span>可混合至多 ' + s.minority + ' 隊</span>'
    if (s.online < s.present)
      options += '<label><input type="checkbox" id="drop" ' + (drop ? 'checked' : '') + '>排除離線</label>'
  }
  if (playing && ['bible', 'mix', 'art'].includes(k))
    options =
      '<select aria-label="更換代表" id="delegate"><option value="">更換代表</option>' +
      game.teams
        .map((t) => '<option value="' + t.id + '">' + String.fromCharCode(t.id + 65) + ' 隊</option>')
        .join('') +
      '</select>'
  let controls = ''
  if (playing)
    controls =
      button('pause', s.paused ? '繼續' : '暫停') +
      button('close', k === 'intro' ? '略過片頭' : '提前收題', s.paused)
  if (s.phase === 'sealed')
    controls =
      button('reveal', '揭曉 · Reveal') +
      (['cube', 'side', 'memory', 'port', 'bible', 'art', 'mix'].includes(k)
        ? button('void', '取消本題')
        : '')
  if (s.phase === 'retry') controls = button('retry', '重開未交棒')
  if (s.phase === 'result') controls = button('next', k === 'rank' ? '確認分隊' : '下一步 →')
  if (s.phase === 'result' && k === 'intro') controls += button('replay', '重播片頭')
  if (s.phase === 'end') controls = button('finish', '結束房間')
  const navigation = count > 1 ? button('prev', '‹') + (page + 1) + ' / ' + count + button('more', '›') : ''
  shell(
    board(s, page),
    '<span id="elapsed"></span>' + options + navigation + controls + button('full', '全螢幕'),
  )
  Object.assign($('#stage').dataset, { kind: k, phase: s.phase, seq: s.seq })
  if ($('#delegate'))
    $('#delegate').onchange = (e) => {
      if (e.target.value === '') return
      if (changeSender(game, Number(e.target.value))) publish()
      else {
        e.target.value = ''
        alert('該隊已交卷或沒有其他在線隊員。')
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
  click('full', fullscreen)
  click('prev', () => {
    page = (page + count - 1) % count
    hostView()
  })
  click('more', () => {
    page = (page + 1) % count
    hostView()
  })
  click('pause', () => {
    pause(game)
    publish()
  })
  click('close', () => {
    if (confirm('確定立即收題？未送出的答案不計分。')) closeRound()
  })
  click('void', () => {
    if (confirm('取消這題並返還能力？')) {
      if (!reveal(game, true)) return alert('必須保留任務所需回合。')
      publish()
    }
  })
  click('retry', () => {
    retryPaint(game)
    publish()
  })
  click('reveal', () => {
    reveal(game)
    page = 0
    publish()
  })
  click('next', () => {
    if (k === 'rank' && drop && !confirm('確定移除尚未回座的離線玩家？')) return
    if (!advance(game, pickSize, drop))
      return alert('至少需要兩名玩家，傳畫每隊至少兩人在線。請等候重新加入。')
    page = 0
    publish()
  })
  click('finish', () => {
    if (!confirm('確認關閉房間？成績不會保存。')) return
    for (const c of peers.values()) send(c, { phase: 'finished' })
    window.onbeforeunload = null
    setTimeout(() => {
      peer.destroy()
      location.replace('./')
    }, 450)
  })
  stageGraphics(s, game.duration - time(game), page)
}
function closeRound() {
  if (!seal(game)) return
  const k = game.r.kind
  if (k === 'intro') reveal(game)
  if (['watch', 'first', 'draft', 'paint', 'offer', 'stake'].includes(k) && game.phase === 'sealed') {
    reveal(game)
    advance(game)
    page = 0
  }
  publish()
}
function playerState(p) {
  const s = screen(game, p.id)
  if (s.kind === 'art' && s.used === 'focus' && !s.pts && s.phase === 'play') {
    s.focus = pixel(game.r.id, Math.min(7, 1 + Math.floor((game.duration - time(game)) / 2000))).toDataURL(
      'image/jpeg',
      0.82,
    )
  }
  return { ...s, revision }
}
function publish(team) {
  if (!game) {
    lobby()
    for (const c of peers.values()) send(c, { phase: 'lobby', count: connected().length })
    return
  }
  revision++
  hostView()
  for (const [p, c] of peers) if (team === undefined || p.team === team) send(c, playerState(p))
}
function accept(c) {
  let p
  if (c.serialization !== 'binary') {
    c.close()
    return
  }
  const timeout = setTimeout(() => {
    if (!p) c.close()
  }, 18000)
  const reject = (reason = 'INVALID') => {
    send(c, { phase: 'error', reason })
    setTimeout(() => c.close(), 400)
  }
  function lost() {
    clearTimeout(timeout)
    if (p && peers.get(p) === c) {
      peers.delete(p)
      p.online = false
      publish()
    }
  }
  c.on('error', lost)
  c.on('close', lost)
  c.on('data', (msg) => {
    if (!msg || typeof msg !== 'object') return
    if (!p) {
      if (
        msg.kind !== 'hello' ||
        typeof msg.name !== 'string' ||
        !['m', 'f'].includes(msg.gender) ||
        msg.room !== code
      )
        return reject()
      const name = msg.name.normalize('NFC').trim()
      if (!name || name.length > 12 || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name))
        return reject()
      const match = players.find((x) => x.name.toLowerCase() === name.toLowerCase())
      if (match && (match.left || seats.get(match) !== msg.seat)) return reject()
      if (!match) {
        if (!game && players.length >= 40) {
          const stale = players.findIndex((x) => !x.online)
          if (stale >= 0) seats.delete(players.splice(stale, 1)[0])
        }
        if (game || players.length >= 40) return reject(game ? 'WRONG_PHASE' : 'FULL')
        p = { name, gender: msg.gender }
        players.push(p)
        seats.set(p, uuid())
      } else {
        p = match
        if (!game) p.gender = msg.gender
      }
      clearTimeout(timeout)
      const old = peers.get(p)
      peers.set(p, c)
      p.online = true
      old?.close()
      send(c, { phase: 'seat', seat: seats.get(p) })
      publish()
      return
    }
    if (
      !game ||
      peers.get(p) !== c ||
      msg.room !== code ||
      typeof msg.uid !== 'string' ||
      msg.uid.length > 64
    )
      return
    const replayed = game.receipts.has(p.id + ':' + msg.uid)
    const reason = receive(game, p.id, msg),
      ok = reason === null
    send(c, { phase: 'ack', uid: msg.uid, ok, reason })
    if (!ok || replayed) {
      send(c, playerState(p))
      return
    }
    if (game.r.kind === 'draft') {
      closeRound()
      return
    }
    revision++
    if (p.team >= 0 && game.r.kind !== 'stake')
      for (const [q, channel] of peers) {
        if (q.team === p.team) send(channel, playerState(q))
      }
    else send(c, playerState(p))
    const strip = $('#stage .strip span')
    if (strip) strip.textContent = '已收 / Received　' + game.answers.size + ' / ' + screen(game).total
  })
}
function watchPeer() {
  const current = peer
  current.on('disconnected', () =>
    queueMicrotask(() => {
      if (current === peer && current.disconnected && !current.destroyed) {
        warning('配對服務斷線 · Signaling disconnected')
        try {
          current.reconnect()
        } catch (e) {
          console.warn(e.type)
        }
      }
    }),
  )
  current.on('open', () => warning())
}
async function host(attempt = 0) {
  app.innerHTML = '<h2>準備中 · Preparing…</h2>'
  if (!attempt) {
    try {
      await prepare(paintings.map((a) => a[0]))
    } catch (e) {
      return showError('圖片載入失敗 · Artwork unavailable')
    }
  }
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => chars[n % chars.length]).join('')
  invitation = new URL('./', location.href)
  invitation.searchParams.set('room', code)
  qr = await QRCode.toDataURL(invitation.href, { width: 320, margin: 3 })
  const current = (peer = new Peer(prefix + code, { secure: true }))
  let opened = false
  const limit = setTimeout(() => {
    if (!opened) {
      current.destroy()
      showError('開房逾時 · Room timed out')
    }
  }, 22000)
  current.once('open', () => {
    opened = true
    clearTimeout(limit)
    lobby()
  })
  current.on('connection', accept)
  current.on('error', (e) => {
    if (!opened) {
      clearTimeout(limit)
      current.destroy()
      if (e.type === 'unavailable-id' && attempt < 3) return host(attempt + 1)
      showError('無法建立房間 · ' + e.type)
    } else warning('連線提醒 · ' + e.type)
  })
  watchPeer()
  window.onbeforeunload = (e) => {
    if (game?.phase !== 'end') {
      e.preventDefault()
      e.returnValue = true
    }
  }
}
let nick = '',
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
function frame(inner) {
  document.documentElement.lang = en ? 'en' : 'zh-Hant'
  app.innerHTML =
    '<aside id="player"><header>' +
    mark +
    '<time></time>' +
    button('language', tr('English', '繁中')) +
    '</header>' +
    inner +
    '</aside>'
  click('language', setLang)
}
function joinForm() {
  nick = nick || recall('night-name-' + code) || ''
  gender = gender || recall('night-gender-' + code) || ''
  frame(
    '<img class="banner" src="./voyage.png" alt=""><form><label>' +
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
      '</option></select></label><p class="note">' +
      tr(
        '用暱稱參加。掉線請在原分頁用相同暱稱重連。',
        'Use a nickname. Rejoin with the same nickname in this tab.',
      ) +
      '</p><button class="cta">' +
      tr('加入房間', 'Join room') +
      '</button></form>',
  )
  const f = $('form')
  f.nick.value = nick
  f.gender.value = gender
  f.nick.oninput = () => (nick = f.nick.value)
  f.gender.onchange = () => (gender = f.gender.value)
  f.room.oninput = () => {
    code = clean(f.room.value)
    f.room.value = code
  }
  f.onsubmit = (e) => {
    e.preventDefault()
    nick = f.nick.value.normalize('NFC').trim()
    code = clean(f.room.value)
    gender = f.gender.value
    if (!nick || code.length !== 6) return warning('請檢查房號和暱稱 · Check your code and nickname')
    url.searchParams.set('room', code)
    history.replaceState(null, '', url)
    connect()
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
function connect() {
  app.innerHTML = '<h2>' + tr('連線中', 'Connecting') + ' · ' + code + '</h2>'
  // A fresh transport ID avoids an extra /id request for every phone. It never authenticates a seat.
  peer = new Peer('guest-' + uuid(), { secure: true })
  let entered = false,
    failed = false
  const fail = (message) => {
    if (failed) return
    failed = true
    clearTimeout(limit)
    clearTimeout(ackTimer)
    peer.destroy()
    showError(message)
  }
  const limit = setTimeout(
    () => fail(tr('逾時，請核對房號或改用相同 Wi-Fi', 'Timeout. Check the code or try the same Wi-Fi.')),
    24000,
  )
  peer.on('error', (e) => {
    if (!entered || peer.destroyed) fail(tr('無法連線 · ', 'Connection failed · ') + e.type)
  })
  peer.once('open', () => {
    link = peer.connect(prefix + code, { reliable: true, serialization: 'binary' })
    const key = 'night-seat-' + code + '-' + nick.toLowerCase()
    link.on('open', () => send(link, { kind: 'hello', name: nick, gender, room: code, seat: recall(key) }))
    link.on('error', () => fail(tr('連線中斷，請在原分頁重連', 'Disconnected. Rejoin in this tab.')))
    link.on('close', () => {
      if (state?.phase !== 'end') fail(tr('房主離開或連線中斷', 'Host left or connection lost'))
    })
    link.on('data', (s) => {
      if (failed || !s || typeof s !== 'object') return
      if (s.phase === 'error' && s.reason === 'FULL') return fail(reasons.FULL[+en])
      if (s.phase === 'error' || s.phase === 'removed')
        return fail(tr('暱稱重複、已開局或名額已滿', 'Name taken, room started or full'))
      if (s.phase === 'seat' && typeof s.seat === 'string') {
        entered = true
        clearTimeout(limit)
        remember(key, s.seat)
        remember('night-name-' + code, nick)
        remember('night-gender-' + code, gender)
        return
      }
      if (!entered) return
      if (s.phase === 'finished') {
        failed = true
        for (const k of [key, 'night-name-' + code, 'night-gender-' + code]) remember(k, null)
        peer.destroy()
        return
      }
      if (s.phase === 'ack') {
        if (pending?.uid === s.uid) {
          pending = null
          clearTimeout(ackTimer)
          feedback = s.ok ? '' : (Object.hasOwn(reasons, s.reason) ? reasons[s.reason] : reasons.INVALID)[+en]
        }
        return
      }
      if (s.phase === 'lobby' && Number.isInteger(s.count) && s.count >= 1 && s.count <= 40) {
        state = s
        drawMobile()
        return
      }
      if (
        !['play', 'retry', 'sealed', 'result', 'end'].includes(s.phase) ||
        !Number.isSafeInteger(s.seq) ||
        !Number.isSafeInteger(s.revision) ||
        s.revision < state?.revision
      )
        return
      const changed = s.seq !== state?.seq || s.phase !== state?.phase
      if (changed) {
        pending = null
        clearTimeout(ackTimer)
        feedback = ''
        draft = { selection: [], number: '', lines: [], items: [] }
        window.scrollTo(0, 0)
      } else if (s.used !== state.used || s.disabled?.length !== state.disabled?.length) draft.selection = []
      at = performance.now()
      state = s
      drawMobile()
    })
  })
  watchPeer()
}
function transmit(type, value) {
  if (pending || !link?.open) return
  pending = { seq: state.seq, room: code, type, value, uid: uuid() }
  let n = 0
  function deliver() {
    if (!pending) return
    if (n++ >= 3) {
      warning(tr('尚無回執，請在原分頁重連', 'No receipt. Rejoin in this tab.'))
      return
    }
    send(link, pending)
    ackTimer = setTimeout(deliver, 2500)
  }
  deliver()
  drawMobile()
}
function drawMobile() {
  if (state.phase === 'lobby') {
    frame(
      '<img class="banner" src="./voyage.png" alt=""><form><h2>' +
        esc(nick) +
        '</h2><div id="lobby">' +
        code +
        ' · ' +
        state.count +
        ' ' +
        tr('人已加入', 'joined') +
        '</div><p>' +
        tr('請保持此分頁開啟，等候主持人開始。', 'Keep this tab open and wait for the host.') +
        '</p></form>',
    )
    return
  }
  const s = state
  const content = pending
    ? '<p>' + tr('等待收件確認…', 'Waiting for receipt…') + '</p>'
    : mobile(s, en, draft)
  frame(
    '<form data-seq="' +
      s.seq +
      '" data-phase="' +
      esc(s.phase) +
      '" data-kind="' +
      esc(s.kind) +
      '">' +
      content +
      '<p id="feedback" role="alert">' +
      esc(feedback) +
      '</p></form>',
  )
  if (s.focus && $('#focus') && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s.focus))
    $('#focus').src = s.focus
  for (const el of document.querySelectorAll('[data-use]')) el.onclick = () => transmit('use', el.dataset.use)
  click('freeze', () => transmit('lock', null))
  const multi = s.kind === 'memory' && s.mode === 3
  const opt = [...document.querySelectorAll('[data-i]')]
  function update() {
    for (const el of opt)
      el.setAttribute('aria-pressed', String(draft.selection.includes(draft.items[Number(el.dataset.i)].v)))
    if ($('#order')) $('#order').textContent = draft.selection.map((i) => icons[i][+en]).join(' → ')
    if (opt.length) $('#submit').disabled = draft.selection.length !== (multi ? 3 : 1)
  }
  for (const el of opt)
    el.onclick = () => {
      const v = draft.items[Number(el.dataset.i)].v
      if (!multi) draft.selection = [v]
      else if (draft.selection.includes(v)) draft.selection = draft.selection.filter((x) => x !== v)
      else if (draft.selection.length < 3) draft.selection.push(v)
      update()
    }
  update()
  if ($('#value')) $('#value').oninput = (e) => (draft.number = e.target.value)
  if ($('canvas')) {
    if (s.image) picture($('canvas'), s.image, false)
    else {
      picture($('canvas'), draft.lines, true)
      $('#submit').disabled = !draft.lines.length
    }
  }
  $('form').onsubmit = (e) => {
    e.preventDefault()
    if (!$('#submit') || $('#submit').disabled) return
    transmit(
      'submit',
      s.kind === 'paint'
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
  if (game) {
    if (game.phase === 'play' && game.paused === null && time(game) <= 0) {
      closeRound()
      return
    }
    const left = time(game),
      ms = game.duration - left
    if ($('#elapsed'))
      $('#elapsed').textContent =
        '已用 ' +
        Math.floor((now - startAt) / 60000) +
        ' 分 · 餘約 ' +
        Math.ceil(
          (game.plan.slice(game.pos + 1).reduce((a, r) => a + r.seconds + (r.kind === 'relay' ? 150 : 0), 0) *
            1000 +
            left) /
            60000,
        ) +
        ' 分純作答'
    if ($('#stage time')) {
      const seconds = game.r.kind === 'art' && left > 5000 ? left - 5000 : left
      $('#stage time').textContent = game.phase === 'play' ? Math.ceil(seconds / 1000) + 's' : ''
    }
    if (game.r.kind === 'art' && left <= 5000 && $('#pts')) $('#pts').textContent = '鎖定截止 · Closed'
    if (game.paused !== null) return
    if (['intro', 'cube', 'art'].includes(game.r.kind)) stageGraphics(screen(game), ms, page)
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
    let remaining = left
    if (state.kind === 'art') remaining = state.pts ? state.answerLeft - ms : left - 5000
    if ($('#freeze')) {
      $('#freeze').textContent =
        tr('鎖定 ', 'Lock ') + (100 - Math.min(7, Math.floor(elapsed / 2000)) * 10) + ' pts'
      $('#freeze').disabled = remaining <= 0
    }
    if (remaining <= 0 && $('#submit')) $('#submit').disabled = true
    if ($('#player time')) $('#player time').textContent = Math.max(0, Math.ceil(remaining / 1000)) + 's'
  }
}
setInterval(tick, 80)
document.addEventListener('keydown', (e) => {
  if (
    !game ||
    e.repeat ||
    e.target.matches('input,select,textarea') ||
    (e.key === ' ' && e.target.matches('button'))
  )
    return
  if (e.key.toLowerCase() === 'p') $('#pause')?.click()
  if (e.key === ' ') {
    e.preventDefault()
    ;($('#next') || $('#reveal') || $('#close'))?.click()
  }
})
if (code || innerWidth < 760) joinForm()
else home()
