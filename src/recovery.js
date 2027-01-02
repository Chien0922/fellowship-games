// Pairing is scoped to a live, unauthenticated route. Never serialize a challenge.
const lifetime = 90000
export function seatRecovery(eligible) {
  const requests = new Map(), recent = new WeakMap()
  let dialog
  function remove(route, reason) {
    const entry = requests.get(route)
    if (!entry) return
    clearTimeout(entry.timer)
    requests.delete(route)
    if (reason) entry.reject(reason)
  }
  function refresh() {
    for (const [route, entry] of requests) {
      if (!route.open) remove(route)
      else if (Date.now() >= entry.expires) remove(route, 'EXPIRED')
      else if (!eligible(entry.player)) remove(route, 'UNAVAILABLE')
    }
    if (typeof document === 'undefined') return
    const button = document.getElementById('manageSeats')
    if (button) button.textContent = '回座管理' + (requests.size ? ' · ' + requests.size : '')
    const alert = document.getElementById('seatAlert')
    if (alert) {
      alert.hidden = !requests.size
      alert.textContent = requests.size ? '待回座 · ' + requests.size : ''
    }
    dialog?.update()
  }
  function request(route, player, reject, accept) {
    refresh()
    if (!eligible(player)) return reject('UNAVAILABLE')
    const now = Date.now()
    const history = (recent.get(player) || []).filter(t => now - t < 60000)
    if (history.length >= 4 || requests.size >= 40) return reject('BUSY')
    recent.set(player, [...history, now])
    let digits
    do {
      digits = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0')
    } while ([...requests.values()].some(r => r.digits === digits))
    const timer = setTimeout(() => {
      remove(route, 'EXPIRED')
      refresh()
    }, lifetime)
    requests.set(route, { player, reject, accept, digits, timer, expires: now + lifetime, mistakes: 0 })
    route.once('close', () => {
      remove(route)
      refresh()
    })
    route.send({ phase: 'pairing', digits, ttl: lifetime })
    refresh()
  }
  function decide(player, digits) {
    refresh()
    const group = [...requests].filter(([, entry]) => entry.player === player)
    if (!group.length) return '申請已失效，請重新申請'
    const match = group.find(([, entry]) => entry.digits === digits)
    if (match) {
      // Consume all competing claims before binding the one matching route.
      for (const [route] of group) remove(route, route === match[0] ? null : 'UNAVAILABLE')
      match[1].accept()
      refresh()
      return '已核准回座'
    }
    if (digits !== null) {
      for (const [, entry] of group) entry.mistakes++
      if (group.every(([, entry]) => entry.mistakes < 3)) return '配對碼不符，請再核對手機'
    }
    for (const [route] of group) remove(route, 'DENIED')
    refresh()
    return digits === null ? '已拒絕此席申請' : '配對碼錯誤三次，請重新申請'
  }
  function manage() {
    if (dialog) return
    const panel = dialog = document.createElement('dialog')
    panel.className = 'recovery'
    panel.innerHTML = '<header><h2>回座管理</h2><button type="button">關閉</button></header>' +
      '<p>請本人出示手機，確認原暱稱與身分後，再輸入手機上的六位數。核准後原分頁失效。</p>' +
      '<form autocomplete="off"><label>待回座玩家<select id="pairSeat"></select></label>' +
      '<label>手機配對碼<input id="pairInput" type="password" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="off" required></label>' +
      '<nav><button id="denySeat" type="button">拒絕此席全部申請</button><button id="approveSeat">核准回座</button></nav></form>' +
      '<p role="status"></p>'
    const select = panel.querySelector('select'), input = panel.querySelector('input')
    const status = panel.querySelector('[role=status]')
    let selected
    panel.update = () => {
      const available = [...new Set([...requests.values()].map(r => r.player))]
      if (!available.includes(selected)) {
        if (selected) status.textContent = '原申請已失效或已離線'
        selected = available[0]
        input.value = ''
      }
      panel.querySelector('form').hidden = !selected
      if (!selected) {
        status.textContent ||= '尚無申請。請玩家用原暱稱按「取回原座位」。'
        return
      }
      select.replaceChildren(...available.map(p => new Option(p.name, p.name, false, p === selected)))
      select.onchange = () => {
        selected = available[select.selectedIndex]
        input.value = status.textContent = ''
      }
    }
    const act = (digits) => {
      input.value = ''
      status.textContent = decide(selected, digits)
    }
    panel.querySelector('form').onsubmit = e => {
      e.preventDefault()
      act(input.value)
    }
    panel.querySelector('#denySeat').onclick = () => act(null)
    panel.querySelector('header button').onclick = () => panel.close()
    panel.onclose = () => {
      panel.remove()
      dialog = null
    }
    document.body.append(panel)
    refresh()
    panel.showModal()
    if (selected) input.focus()
  }
  return { request, refresh, decide, manage }
}
