import {Peer} from 'peerjs'
import QRCode from 'qrcode'
import {start,advance,submit,settle,screen,pack,unpack} from './game.js'
import {wishes} from './content.js'

const app=document.querySelector('#app')
const $=selector=>app.querySelector(selector)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const btn=(id,label,style='primary')=>'<button type="button" id="'+id+'" class="'+style+'">'+esc(label)+'</button>'
const click=(id,fn)=>{$('#'+id).onclick=fn}
const prefix='isle-v1-'
const url=new URL(location.href)
const clean=s=>s.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6)
let code=clean(url.searchParams.get('room')||'')
let peer,game,qr,link,timer,token,pending,mode='long',isHost=false
const saveKey='isle-host'
const players=[]
const peers=new Map()
const seats=new Map()
function recall(key){
  try{return sessionStorage.getItem(key)}catch(e){console.warn('此分頁無法還原座位',e.name);return null}
}
function remember(key,value){
  try{sessionStorage.setItem(key,value);return true}catch(e){
    unsaved.hidden=false
    return false
  }
}
// 整場存在主持人的分頁，重新整理後由 host(saved) 還原。
function save(){
  const ok=remember(saveKey,JSON.stringify({
    v:1,code,token,mode,
    players:players.map(p=>({...p,seat:seats.get(p)})),
    game:game&&pack(game)
  }))
  if(ok)unsaved.hidden=true
}
function savedRoom(){
  const text=recall(saveKey)
  if(!text)return null
  try{
    const data=JSON.parse(text)
    return data.v===1&&clean(data.code)===data.code&&Array.isArray(data.players)?data:null
  }catch(e){console.warn('保存的場次無法讀取',e.name);return null}
}
const online=()=>players.filter(p=>p.online).length
const showError=msg=>{
  clearInterval(timer)
  app.innerHTML='<div class="center"><h2>連線提醒</h2><p role="alert">'+esc(msg)+'</p>'+btn('again','重新連線')+'</div>'
  click('again',()=>location.reload())
}
function home(){
  const saved=savedRoom()
  const resumable=saved&&saved.game?.phase!=='end'
  app.innerHTML=`<section class="landing"><div>
    <div class="label">01 — 07　・　海島探險</div><h1>同行小島</h1>
    <p>一人一支手機，一起找到小屋、接力畫圖，為整座島點亮燈火。</p>
    <div class="stack">${resumable?btn('resume','回到房間 '+saved.code+'　→','gold'):''}${btn('join','加入房間　→','gold')}${btn('host','我是主持人　＋ 開房')}</div>
    <p class="hint">2–40 人　／　7 種挑戰　／　聖經小學堂　／　免註冊<br>用暱稱參加。PeerJS Cloud 協助配對，資料由主持人的瀏覽器暫存。請勿傳送個資。</p></div>
    <img class="art" alt="海島教堂與夕陽下的帆船" src="./island.svg"></section>`
  if(resumable)click('resume',()=>host(saved))
  click('host',()=>host())
  click('join',joinForm)
}
function joinForm(){
  app.innerHTML=`<section class="center"><div class="label">WELCOME ABOARD</div><h2>加入房間</h2>
  <form class="stack"><label>房間碼<input name="room" required maxlength="6" value="${code}" autocomplete="off" autocapitalize="characters" placeholder="六碼英數"></label>
  <label>暱稱<input name="nick" required maxlength="12" autocomplete="off" placeholder="最多 12 字"></label>
  <button class="gold">登島　→</button><p class="error" role="alert"></p></form>
  <p class="hint">使用暱稱，不填真名。主持人的裝置會收到作答和畫作。若中途掉線，用相同瀏覽器分頁和暱稱重新加入。</p></section>`
  const form=$('form')
  form.room.oninput=()=>{form.room.value=clean(form.room.value)}
  form.nick.value=recall('isle-name-'+code)||''
  form.onsubmit=e=>{
    e.preventDefault()
    const nick=form.nick.value.trim()
    code=clean(form.room.value)
    if(code.length!==6||!nick){$('.error').textContent='請輸入六碼房間碼和暱稱。';return}
    url.searchParams.set('room',code)
    history.replaceState(null,'',url)
    connect(nick)
  }
}
function roster(rows,gains){
  return '<div class="list">'+rows.map((p,i)=>`<div class="name ${p.done?'ok':''}"><span>${p.online?'':'離線 · '}${p.team?esc(p.team)+'　':''}${esc(p.name)} ${p.done?'✓':''}</span><b>${gains?'+'+gains[i]+'　':''}${p.score??''}</b></div>`).join('')+'</div>'
}
function lobby(){
  const joinURL=new URL('./',location.href)
  joinURL.searchParams.set('room',code)
  app.innerHTML=`<section class="lobby"><div class="center"><div class="label">掃碼上島　/　房間碼</div><code>${code}</code>
    <img class="qr" alt="玩家加入房間 QR Code" src="${qr}"><p><a href="${joinURL.href}" target="_blank" rel="noopener">開啟玩家連結 ↗</a></p>
    <p class="hint">主持人請保持分頁開啟。重新整理會回到這一場，關閉分頁就會結束。<br>自己也要玩，請使用另一支手機。</p></div>
    <div><h2>集合中　${online()} 人</h2>
    <label>選擇遊戲<select><option value="long">完整旅程 · 7 關，含 5 題問答</option><option value="short">輕旅行 · 7 關，含 2 題問答</option><option value="school">聖經小學堂 · 10 題聖經四選一</option></select></label>
    <div class="stack">${btn('start',online()<2?'還需要 '+(2-online())+' 人':'出發　→','gold')}</div>
    ${players.length?roster(players):'<p>用手機掃碼或輸入房間碼。</p>'}
    <p class="hint">開始後鎖定名單。6 人以上會自動分隊，少於 6 人同隊。每人用手機作答，總分各自累計。</p></div></section>`
  $('select').value=mode
  $('select').onchange=e=>{mode=e.target.value;save()}
  $('#start').disabled=online()<2
  click('start',()=>{
    if(online()<2||game)return
    for(const p of players.filter(p=>!p.online)){players.splice(players.indexOf(p),1);seats.delete(p)}
    game=start(players,mode)
    next()
  })
}
function send(c,data){if(c.open)c.send(data)}
function publish(){
  if(!game)lobby()
  else play(screen(game,null))
  save()
  for(const [p,c] of peers)send(c,game?screen(game,players.indexOf(p)):{phase:'lobby',count:online(),name:p.name})
}
function next(){
  clearInterval(timer)
  advance(game)
  publish()
}
function endRound(){
  if(game.phase!=='play')return
  clearInterval(timer)
  settle(game)
  publish()
}
function accept(c){
  let player
  if(c.serialization!=="binary"){c.close();return}
  const reject=reason=>send(c,{phase:'error',reason})
  const timeout=setTimeout(()=>{if(!player)c.close()},18000)
  function lost(){
    clearTimeout(timeout)
    if(player&&peers.get(player)===c){
      peers.delete(player)
      player.online=false
      publish()
    }
  }
  c.on('error',lost)
  c.on('close',lost)
  c.on('data',data=>{
    if(!data||typeof data!=='object')return
    if(!player){
      if(data.kind!=='hello'||typeof data.name!=='string')return
      const name=data.name.trim()
      if(!name||name.length>12||/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/u.test(name))return reject('暱稱不適用，請更換。')
      let p=players.find(row=>row.name===name)
      if(p&&seats.get(p)!==data.seat)return reject('此暱稱已有人使用，請更換暱稱。')
      if(!p){
        if(!game&&players.length>=40){
          const stale=players.findIndex(row=>!row.online)
          if(stale>=0)seats.delete(players.splice(stale,1)[0])
        }
        if(game||players.length>=40)return reject('已經出發或名額已滿，請等下一場。')
        p={name}
        players.push(p)
        seats.set(p,crypto.randomUUID())
      }
      const previous=peers.get(p)
      player=p
      peers.set(p,c)
      p.online=true
      if(previous){
        send(previous,{phase:'error',reason:'已從另一個分頁重新加入。'})
        previous.close({flush:true})
      }
      clearTimeout(timeout)
      send(c,{phase:'seat',seat:seats.get(p)})
      publish()
    }else if(game&&peers.get(player)===c&&data.kind==='answer'){
      const i=players.indexOf(player)
      if(submit(game,i,data.index,data.value)){
        save()
        play(screen(game,null))
        send(c,screen(game,i))
      }else send(c,{phase:'reject'})
    }
  })
}
function watchPeer(p){
  p.on('disconnected',()=>queueMicrotask(()=>{
    if(p.disconnected&&!p.destroyed){
      warn.hidden=false
      try{p.reconnect()}catch(e){console.warn('重連失敗',e.type)}
    }
  }))
  p.on('open',()=>{warn.hidden=true})
}
async function host(saved){
  isHost=true
  app.innerHTML='<h2>'+(saved?'正在恢復房間 '+saved.code:'正在建立房間')+'…</h2>'
  if(saved){
    ({code,token,mode}=saved)
    for(const {seat,...p} of saved.players){
      p.online=false
      players.push(p)
      seats.set(p,seat)
    }
  }else{
    try{sessionStorage.removeItem(saveKey)}catch(e){console.warn('此分頁無法儲存',e.name)}
    const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    code=Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>chars[n%chars.length]).join('')
    token=crypto.randomUUID()
  }
  const joinURL=new URL('./',location.href)
  joinURL.searchParams.set('room',code)
  qr=await QRCode.toDataURL(joinURL.href,{width:320,margin:3,color:{dark:'#143f38'}})
  openRoom(saved,Date.now()+(saved?60000:20000))
  window.onbeforeunload=e=>{if(game?.phase!=='end'){e.preventDefault();e.returnValue=true}}
  // 主動斷線，讓手機立刻開始重連，配對服務也能馬上釋出房間碼。
  window.onpagehide=()=>peer.destroy()
  window.onpageshow=e=>{if(e.persisted)location.reload()}
}
function openRoom(saved,until){
  // 沿用同一組 token，配對服務才會讓重新整理後的主持人取回房間碼。
  const p=peer=new Peer(prefix+code,{secure:true,token})
  let opened=false,failed=false
  const fail=msg=>{
    if(opened||failed)return
    failed=true
    clearTimeout(limit)
    p.destroy()
    if(saved&&Date.now()+2000<until)setTimeout(openRoom,2000,saved,until)
    else showError(msg)
  }
  // 舊連線若還沒釋出，配對服務不會回應；恢復時早點放棄這次，重試就能取回房間碼。
  const limit=setTimeout(()=>fail((saved?'恢復':'建立')+'房間逾時，請換網路再試。'),Math.min(saved?8000:20000,until-Date.now()))
  p.once('open',()=>{
    clearTimeout(limit)
    opened=true
    // 連上後才還原，進行中的這一關從這時重新計時。
    if(saved?.game)game=unpack(saved.game,players)
    publish()
  })
  p.on('connection',accept)
  p.on('error',e=>{
    if(opened)warn.hidden=false
    else fail('無法'+(saved?'恢復':'建立')+'房間，請重試。'+e.type)
  })
  watchPeer(p)
}
function connect(name){
  app.innerHTML='<h2>正在前往 '+code+'…</h2>'
  let seat=recall('isle-seat-'+code+'-'+name)
  let entered=false,finished=false,giveUp=0
  const quit=msg=>{
    finished=true
    lost.hidden=true
    peer.destroy()
    showError(msg)
  }
  function dial(){
    const p=peer=new Peer({secure:true})
    let joined=false,dropped=false,first=true
    // 進房後斷線會保留畫面並自動重連，主持人重新整理時玩家不必操作。
    const drop=msg=>{
      if(finished||dropped)return
      dropped=true
      clearTimeout(limit)
      if(!entered)return quit(msg)
      p.destroy()
      if($('#final')){finished=true;return}
      giveUp||=Date.now()+180000
      if(Date.now()>giveUp)return quit('主持人已離開或連線中斷。')
      lost.hidden=false
      setTimeout(dial,1000+Math.random()*2000)
    }
    const limit=setTimeout(()=>drop('連線逾時。請核對房間碼，或改用與主持人相同的網路。'),entered?12000:22000)
    p.on('error',e=>{if(!joined||p.destroyed)drop('找不到房間或網路限制連線。'+e.type)})
    p.once('open',()=>{
      const c=link=p.connect(prefix+code,{reliable:true,serialization:'binary'})
      c.on('open',()=>send(c,{kind:'hello',name,seat}))
      c.on('error',()=>drop('連線中斷，請用相同暱稱重新加入。'))
      c.on('close',()=>drop('主持人已離開或連線中斷。'))
      // 主持人的分頁當掉時不會觸發 close，連線停在 disconnected，等五秒仍未恢復就重連。
      let stalled
      c.on('iceStateChanged',state=>{
        clearTimeout(stalled)
        if(state==='disconnected')stalled=setTimeout(drop,5000,'主持人已離開或連線中斷。')
      })
      c.on('data',s=>{
        if(!s||typeof s!=='object'||finished||dropped)return
        if(s.phase==='error'){clearTimeout(limit);return quit(s.reason)}
        if(s.phase==='seat'){
          entered=joined=true;giveUp=0
          clearTimeout(limit)
          lost.hidden=true
          seat=s.seat
          remember('isle-seat-'+code+'-'+name,seat)
          remember('isle-name-'+code,name)
        }else if(s.phase==='lobby'&&Number.isInteger(s.count)&&s.count>=1&&s.count<=40){
          app.innerHTML=`<div class="center"><img class="art" src="./island.svg" alt=""><h2>${esc(name)}，歡迎登島！</h2><p>房間 ${code}　・　已到 ${s.count} 人</p><p>等主持人開始，請保持畫面開啟。</p></div>`
        }else if(s.phase==='reject'){
          pending=null
          if($('#feedback'))$('#feedback').textContent='未收件，請檢查作答或等待揭曉。'
        }else if(['play','result','end'].includes(s.phase)){
          const resend=first
          first=false
          const waiting=s.phase==='play'&&!s.players[s.mine].done
          if(waiting&&$('[data-phase=play] #answer')?.dataset.round===String(s.index)&&!$('#answer .note')){
            // 同一關重連時保留草稿，只校正時間。斷線期間按下的作答補送一次。
            countdown(Date.now()+s.left)
            if(resend&&pending?.index===s.index){send(c,pending);$('#feedback').textContent='傳送中…'}
            return
          }
          pending=null
          play(s)
        }
      })
    })
    watchPeer(p)
  }
  dial()
}
function banner(id,text){
  const p=document.createElement('p')
  p.id=id;p.className='error';p.hidden=true;p.textContent=text
  p.setAttribute('role','status')
  app.before(p)
  return p
}
const warn=banner('warn','配對服務斷線，已連線者可以繼續。新玩家請稍後再試。')
const lost=banner('lost','與主持人的連線中斷，正在自動重新連線。請保持畫面開啟。')
const unsaved=banner('unsaved','瀏覽器無法儲存目前進度。請勿重新整理，否則可能無法回到原處。')
function picture(canvas,lines,editable){
  const ctx=canvas.getContext('2d')
  function redraw(){
    ctx.clearRect(0,0,500,500)
    ctx.strokeStyle='#143f38';ctx.lineWidth=7;ctx.lineCap='round';ctx.lineJoin='round'
    for(const line of lines){
      ctx.beginPath()
      ctx.moveTo(line[0][0],line[0][1])
      for(const p of line)ctx.lineTo(...p)
      ctx.stroke()
    }
  }
  redraw()
  if(!editable)return
  let active
  const plot=e=>{
    if(active!==e.pointerId||lines.at(-1).length>=220)return
    const rect=canvas.getBoundingClientRect()
    const point=n=>Math.min(500,Math.max(0,Math.round(n*500/rect.width)))
    lines.at(-1).push([point(e.clientX-rect.left),point(e.clientY-rect.top)])
    redraw()
    $('#submit').disabled=false
  }
  canvas.onpointerdown=e=>{
    if(active!=null||lines.length>=80)return
    active=e.pointerId
    canvas.setPointerCapture(active)
    lines.push([])
    plot(e)
  }
  canvas.onpointermove=plot
  canvas.onlostpointercapture=()=>{active=null}
  click('undo',()=>{active=null;lines.pop();redraw();$('#submit').disabled=!lines.length})
}
function question(s){
  switch(s.kind){
    case 'count':return s.houses.map(n=>'<div class="hill">'+'⌂'.repeat(Math.min(8,Number(n)))+'</div>').join('')
    case 'watch':return '<div class="tiles">'+s.pack.map(c=>'<span>'+esc(c)+'</span>').join('')+'</div>'
    case 'memory':return '<p class="big">找到 '+esc(s.target)+' 的位置</p>'
    case 'math':return '<p class="big">目標 '+esc(s.target)+' 元</p>'
    case 'budget':return '<table>'+s.list.map(([t,v,n])=>'<tr><td>'+esc(t)+'</td><td>'+esc(v)+' 元</td><td>× '+esc(n)+'</td></tr>').join('')+'</table>'
    case 'quiz':case 'paint':return s.prompt?'<p class="big">'+esc(s.prompt)+'</p>':''
    default:return ''
  }
}
function answer(s){
  const box=$('#answer')
  const lock=v=>{
    pending={kind:'answer',index:s.index,value:v}
    send(link,pending)
    box.querySelectorAll('button').forEach(b=>b.disabled=true)
    $('#feedback').textContent=link.open?'傳送中…':'連線恢復後會自動送出。'
  }
  if(s.kind==='watch')return
  if(s.players[s.mine].done){box.innerHTML='<p class="note">已收到，等待揭曉。</p>';return}
  if(s.kind==='guess'&&!s.drawing){box.innerHTML='<p>上一棒未交畫作，這輪休息。</p>';return}
  let val
  const drawing='<canvas width="500" height="500" aria-label="畫布"></canvas>'
  if(s.kind==='paint'){
    val=[]
    box.innerHTML=drawing+'<div class="tools">'+btn('undo','上一步','')+btn('submit','送出畫作')+'</div>'
    picture($('canvas'),val,true)
  }else if(s.kind==='math'){
    val=[]
    box.innerHTML='<div class="tiles">'+s.tickets.map(v=>'<button>'+esc(v)+'</button>').join('')+'</div><div class="stack">'+btn('submit','選三張票')+'</div>'
    box.querySelectorAll('.tiles button').forEach((b,i)=>b.onclick=()=>{
      const n=s.tickets[i]
      if(val.includes(n))val=val.filter(v=>v!==n)
      else if(val.length<3)val.push(n)
      b.classList.toggle('selected',val.includes(n))
      $('#submit').disabled=val.length!==3
      $('#submit').textContent=val.length===3?'送出 '+val.join(' ＋ '):'已選 '+val.length+' / 3'
    })
  }else if(s.options){
    box.innerHTML=(s.kind==='guess'?'<p>來自 '+esc(s.artist)+' 的畫</p>'+drawing:'')+
      '<div class="'+(s.kind==='memory'?'tiles':'options')+'">'+s.options.map(t=>'<button>'+esc(t)+'</button>').join('')+'</div><div class="stack">'+btn('submit','確認送出')+'</div>'
    if(s.drawing)picture($('canvas'),s.drawing,false)
    const picks=box.querySelectorAll('.options button,.tiles button')
    picks.forEach((b,i)=>b.onclick=()=>{
      val=i;picks.forEach(p=>p.classList.toggle('selected',p===b))
      $('#submit').disabled=false
    })
  }else{
    box.innerHTML='<div class="stack"><input aria-label="你的答案" inputmode="numeric" maxlength="4" placeholder="輸入整數">'+btn('submit','確認送出')+'</div>'
    $('input').oninput=e=>{val=Number(e.target.value);$('#submit').disabled=!/^\d{1,4}$/.test(e.target.value)}
  }
  $('#submit').disabled=true
  click('submit',()=>lock(val))
}
function ranking(s){
  const order=s.players.map((p,i)=>({...p,i})).sort((a,b)=>b.score-a.score)
  const teams=[...new Set(order.map(p=>p.team))]
  const teamScores=teams.map(team=>{
    const members=order.filter(p=>p.team===team)
    return {team,avg:Math.round(members.reduce((a,p)=>a+p.score,0)/members.length)}
  }).sort((a,b)=>b.avg-a.avg)
  app.innerHTML=`<section id="final" class="play"><div class="label">終點　/　全員到岸</div><h2>謝謝你，一路同行。</h2>
    ${teams.length>1?'<p class="note">隊伍平均　'+teamScores.map(t=>esc(t.team)+' '+t.avg).join('　')+'</p>':''}
    <h3>個人積分</h3>${order.map(p=>`<div class="name ${p.i===s.mine?'ok':''}"><span>＃${1+order.findIndex(v=>v.score===p.score)}　${esc(p.name)}　${esc(p.team)}<br><small>${esc(p.i===s.mine&&s.mode!=='school'?(p.wish||'未選心願'):'')}</small></span><b>${Number(p.score)} 分</b></div>`).join('')}
    <p class="hint">同分並列。可以截圖留念，關閉主持頁後不保留這一場。</p><a href="./">回首頁</a></section>`
}
function play(s){
  clearInterval(timer)
  if(s.phase==='end')return ranking(s)
  const player=s.players[s.mine]
  const result=s.phase==='result'
  app.innerHTML=`<section class="play" data-phase="${result?'result':'play'}" data-index="${Number(s.index)}">
    <div class="row"><div class="label">${isHost?'房間 '+code:esc(player.name)+' ・ '+esc(player.team)+' ・ '+Number(player.score)+' 分'}　/　${Number(s.index)+1} OF ${Number(s.total)}</div>
    ${result?'':'<div class="time"></div>'}</div>
    <h2>${esc(s.title)}</h2>
    ${result?'<p class="note">'+esc(s.note)+'</p>':'<p>'+esc(s.help)+'</p>'+question(s)}
    <div id="answer" data-round="${Number(s.index)}"></div><p id="feedback" role="status"></p>
    </section>`
  const box=$('#answer')
  if(isHost){
    const showOptions=!result&&s.options&&s.kind!=='memory'
    box.innerHTML=(showOptions?'<div class="options">'+s.options.map(v=>'<div class="note">'+esc(v)+'</div>').join('')+'</div>':'')+
      (!result&&s.kind!=='watch'?'<p>收件 '+s.received+' / '+s.players.length+'</p>':'')+
      '<div class="stack">'+btn('proceed',result?s.index+1===s.total?'查看最終排名':'下一步　→':s.kind==='watch'?'蓋上行囊':'提前結算','gold')+'</div>'+
      roster(s.players,result?s.gains:null)
    click('proceed',result?next:endRound)
  }else if(result){
    box.innerHTML='<p class="big">本輪 ＋'+Number(s.gains[s.mine])+' 分</p>'+(s.answer?'<p>畫題是 '+esc(s.answer)+'</p>':'')+'<p>等待主持人繼續。</p>'
  }else answer(s)
  if(!result)countdown(isHost?game.deadline:Date.now()+s.left)
}
function countdown(deadline){
  clearInterval(timer)
  const tick=()=>{
    const sec=Math.max(0,Math.ceil((deadline-Date.now())/1000))
    $('.time').textContent=sec+' 秒'
    if(!sec){clearInterval(timer);if(isHost)endRound()}
  }
  timer=setInterval(tick,250)
  tick()
}
const reloaded=performance.getEntriesByType('navigation')[0]?.type==='reload'
const saved=!code&&reloaded&&savedRoom()
if(code)joinForm()
else if(saved)host(saved)
else home()
