import { esc } from './html.js'

const letters = 'ABCD'
const devices = [
  '<path d="M4 8a6 6 0 0 1 6-6h4v10H8a4 4 0 0 1-4-4ZM8 12v12a2 2 0 0 0 4 0V12M28 12a6 6 0 0 0-6-6h-4v10h6a4 4 0 0 0 4-4ZM24 16v12a2 2 0 0 1-4 0V16"/>',
  '<rect x="6" y="6" width="20" height="20" rx="6"/><path d="M10 6l1-5h10l1 5M10 26l1 5h10l1-5M16 10v6l5 3M29 12v4"/>',
  '<rect x="5" y="2" width="22" height="28" rx="3"/><path d="M13 27h6M10 14l5-5M10 20L20 10"/>',
  '<path d="M3 17v-1a13 13 0 0 1 26 0v1"/><rect x="2" y="15" width="9" height="14" rx="4"/><rect x="21" y="15" width="9" height="14" rx="4"/>',
]
const symbols = {
  join: '<circle cx="12" cy="10" r="6"/><path d="M2 28v-3a10 8 0 0 1 20 0v3ZM24 6v10m-5-5h10"/>',
  burger: '<path d="M3 13a13 10 0 0 1 26 0ZM3 23h26a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5ZM3 17h5l6 4 6-4h9M10 9h1m4-2h1m4 2h1"/>',
  fish: '<path d="M3 10l7 6-7 6ZM10 16Q20 1 30 16 20 31 10 16Z"/><circle cx="24" cy="15" r="1"/>',
  ticket: '<path d="M13 23V7l14-3v16M13 12l14-3"/><ellipse cx="8.5" cy="24" rx="4.5" ry="3.5"/><ellipse cx="22.5" cy="21" rx="4.5" ry="3.5"/>',
  clock: '<circle cx="16" cy="16" r="13"/><path d="M16 7v10l6 3M16 27v-1M5 16h1M26 16h1"/>',
  family: '<circle cx="16" cy="11" r="6"/><path d="M5 28a11 10 0 0 1 22 0ZM9 10l-3-6 7 2M23 10l3-6-7 2M14 12h.1M18 12h.1"/>',
  orbit: '<circle cx="16" cy="16" r="10"/><ellipse cx="16" cy="16" rx="16" ry="4" transform="rotate(-28 16 16)"/><path d="M27 2v4M25 4h4M5 26v4M3 28h4"/>',
  books: '<path d="M16 8Q10 4 2 6v20q8-2 14 2 6-4 14-2V6q-8-2-14 2v20M6 12q3-1 6 1M6 17q3-1 6 1M20 13q3-2 6-1M20 18q3-2 6-1"/>',
}
function icon(theme, name) {
  const artwork = theme === 'gear' ? devices[['AirPods 4','Apple Watch','iPad mini','AirPods Max'].indexOf(name)] : symbols[theme]
  return '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (artwork || '') + '</svg>'
}

// Nine waves of seventeen fish appear only after the final answer is public.
function catchGrid() {
  const row = '<i></i>'.repeat(17)
  return '<div class="ord-catch" aria-hidden="true">' + Array.from({length:9}, (_,i) =>
    '<div style="--wave:' + i + '">' + row + '</div>').join('') + '</div>'
}

function demo(en) {
  const t = (a,b) => en ? b : a
  const cards = ['50','10','100','20']
  return '<div class="ord-demo"><small>' + t('破冰示範 · 不計分','Warm-up · No points') +
    '</small><strong>' + t('從便宜排到貴，先點哪一張？','Cheapest first. Which comes first?') +
    '</strong><div>' + cards.map((v,i) => '<b>' + letters[i] + '　$' + v + '</b>').join('') +
    '</div><div>' + [1,3,0,2].map((id,i) => '<b style="--slot:' + i + '">' + letters[id] + '　$' + cards[id] + '</b>').join('') +
    '</div><span>' + t('依序點四張，再按送出。點錯可取消。','Tap four cards in order, then submit. Tap again to undo.') + '</span></div>'
}

export function orderStage(s) {
  if (s.explain) return demo(false)
  const { puzzle:p, solution:r } = s
  const order = r?.key ?? [0,1,2,3]
  const footer = r ? (s.received == null ? '' : s.received ? '<b>' + s.perfect + ' / ' + s.received + ' 人全對</b>　' : '本題沒有人送出。') + esc(r.fact[0])
    : s.phase === 'sealed' ? '收件截止，準備揭曉' : '跟旁邊的人商量一下，再用手機排出你的答案。'
  return '<div class="order-stage' + (r ? ' revealed' : '') + '" data-theme="' + esc(p.theme) + '">' +
    '<div class="ord-head"><div><small>' + esc(p.basis[0]) + '</small><strong>' + esc(p.title[0]) +
    '</strong></div><span>' + esc(p.direction[0]) + '</span></div><div class="ord-line">' +
    order.map((id,rank) => {
      const c = p.cards[id]
      return '<div class="ord-ticket" data-card="' + id + '" style="--slot:' + rank + ';--from:' + (id-rank) + '">' +
        '<div class="ord-stub"><b>' + letters[id] + '</b>' + icon(p.theme,c[0]) + '</div>' +
        '<strong' + (c[0].length>6 && p.theme==='join' ? ' class="long-name"' : '') + '>' + esc(c[0]) + '</strong><small>' + esc(c[2]) + '</small>' +
        '<div class="ord-price">' + (r ? '<i>' + (rank+1) + '</i>' + esc(r.values[rank][0]) : '<i></i>') + '</div></div>'
    }).join('') +
    (r && p.theme === 'fish' ? '<div class="ord-net">' + catchGrid() + '<div>' +
      order.map((id,i) => '<span data-card="' + id + '"><b>' + letters[id] + '</b>' +
        esc(p.cards[id][0]) + '<strong>' + esc(r.values[i][0]) + '</strong></span>').join('') +
      '</div></div>' : '') + '</div><div class="ord-fact">' + footer + '</div></div>'
}

export function orderPhone(s, en) {
  if (s.explain) return demo(en)
  const { puzzle:p, solution:r, pick } = s
  const l = Number(!!en)
  const t = (a,b) => en ? b : a
  const turn = s.can && !s.done && !s.paused && s.phase === 'play'
  const order = r?.key ?? pick ?? [0,1,2,3]
  const hits = pick && r ? pick.filter((v,i) => v === r.key[i]).length : 0
  const line = r ? (pick ? t('排對 ' + hits + ' / 4 個位置',hits + ' / 4 in place') : t('正確順序','Correct order')) :
    s.paused ? t('暫停中','Paused') : pick ? t('已收到你的順序','Your order was received') :
    turn ? t('依序點選，點錯再點一次','Tap in order. Tap again to undo.') : t('準備揭曉','Get ready')
  const tag = turn ? 'button' : 'div'
  return '<div class="order-phone' + (r ? ' revealed' : '') + '" data-theme="' + esc(p.theme) + '"><small>' + esc(p.basis[l]) + '</small><strong>' + esc(p.title[l]) +
    '</strong><div class="ord-direction"><b>' + esc(p.direction[l]) + '</b>' +
    '<small>' + t('不計分','No points') + '</small>' +
    '</div><div class="ord-progress"><span role="status">' + line + '</span>' +
    (turn ? '<button type="button" class="ord-clear">' + t('重排','Reset') + '</button>' : '') +
    '</div><div class="ord-picks">' + order.map((id,rank) => {
      const c = p.cards[id]
      const correct = r && pick && pick[rank] === id
      return '<' + tag + ' class="ord-option" style="--slot:' + rank + '" data-card="' + id + '"' + (turn ? ' type="button" aria-pressed="false"' : '') +
        '><b>' + letters[id] + '</b><span>' + esc(c[l]) + '<small>' + esc(c[l+2]) + '</small></span>' +
        (r ? '<strong>' + esc(r.values[rank][l]) + '</strong>' : '') +
        '<i' + (correct ? ' class="ord-hit"' : '') + '>' + (turn ? '' : correct ? '✓' : pick || r ? rank+1 : '') + '</i></' + tag + '>'
    }).join('') + '</div>' + (turn ? '<button class="ord-submit" id="submit" disabled type="submit">' + t('還差 4 張','Choose 4 more') + '</button>' :
      r && pick ? '<div class="ord-yours">' + t('你排的','Yours') + '　' + pick.map(i => letters[i]).join(' → ') + '</div>' : '') +
    (r && p.theme === 'fish' ? catchGrid() : '') + '<div class="ord-note">' + (r ? esc(r.fact[l]) : t('可以跟旁邊的人討論','Talk it over with a neighbour')) + '</div></div>'
}

export function bindOrder(form, selected, en, send) {
  const buttons = [...form.querySelectorAll('button.ord-option')]
  const submit = form.querySelector('#submit')
  const clear = form.querySelector('.ord-clear')
  function update() {
    buttons.forEach((b,id) => {
      const rank = selected.indexOf(id)
      b.setAttribute('aria-pressed',String(rank !== -1))
      b.querySelector('i').textContent = rank < 0 ? '' : rank + 1
    })
    clear.disabled = !selected.length
    submit.disabled = selected.length !== 4
    submit.textContent = (submit.disabled ? (en ? 'Choose ' : '還差 ') + (4-selected.length) + (en ? ' more' : ' 張') : (en ? 'Submit' : '送出')) +
      (selected.length ? '　' + selected.map(i => letters[i]).join(' → ') : '')
  }
  buttons.forEach((button,id) => button.onclick = () => {
    const i = selected.indexOf(id)
    if (i === -1) selected.push(id)
    else selected.splice(i,1)
    update()
  })
  clear.onclick = () => { selected.length = 0; update() }
  form.onsubmit = event => {
    event.preventDefault()
    if (submit.disabled || selected.length !== 4) return
    submit.disabled = true
    send(selected.slice())
  }
  update()
}
