// Single-browser design rehearsal. No network, real room or persisted personal data.
const $ = selector => document.querySelector(selector)
const stage = $('#stage'), phone = $('#player'), picker = $('#scene')
const scenes = ['集合','開場','秘密任務','透視方塊','選邊站','經文揭曉','瞬間記憶','席位爭奪','隊長選秀','經文解碼','團隊揭曉','能力三選一','名畫追焦','傳畫接力','全能挑戰','最後抉擇','今夜揭榜']
const seconds = [0,12,30,25,20,0,32,40,8,25,0,20,19,45,25,25,0]
const story = [
  ['燈光亮起，先選一個秘密任務。','Lights up. Choose your secret mission.'],
  ['前半場的對手，可能成為你的隊友。','Your rivals may soon be your teammates.'],
  ['最後一次選擇，留給你自己。','The final call is yours alone.']
]
const emblem = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 0 28 16 16 32 4 16Z M16 3 6.3 16 16 29 25.7 16Z M16 6Q17 15 23 16Q17 17 16 26Q15 17 9 16Q15 15 16 6Z"/></svg>'
const mark = '<span class="brand">'+emblem+' 天選之夜</span>'
const art = '<img class="art" src="spotlight.svg" alt="聚光燈下的三張牌">'
const image = new Image()
image.src = 'spotlight.svg'
let en = false, step = 0, nameValue = '', gender = '', joined = false, selected = -1
let locked = false, paused = false, elapsed = 0, lastTick, frame, phase = 0
let teamRight = null, card = -1, dealt = [], used = false, retry = false
let lockedAt=0
let fishChoice = -1, ageChoice = -1, risk = 0, draft = '', paths = [], fixedTier = null
const tr = (zh,english) => en ? english : zh
const bi = (zh,english) => zh+'<span class="en">'+english+'</span>'
const letters = 'ABCDE'
const abilities = [
 ['排除法','Eliminate','減少一個錯誤選項','Remove one wrong choice'],
 ['額外線索','Clue','取得關鍵提示','Receive a clue'],
 ['再試一次','Second try','錯一次可以改選','Retry after one miss'],
 ['二選一','Fifty-fifty','只留兩個選項','Keep two choices']
]
const age = [['摩西','Moses'],['亞倫','Aaron'],['本節沒交代','Not stated in this verse']]
const fish = [120,144,153,160].map(n=>[n+' 條',n+' fish'])
const mixed = [['獅子','Lion'],['鴿子','Dove'],['驢子','Donkey'],['綿羊','Sheep']]
const ports = ['A','B','C','D','E'].map((v,i)=>[v+' 區 · '+[20,15,10,8,4][i]+' 分','Zone '+v+' · '+[20,15,10,8,4][i]+' pts'])
const quote = ['摩西與亞倫向法老說話時，誰年紀較大？','Who was older when Moses and Aaron spoke to Pharaoh?']
const catchQ = ['彼得拉上岸的網裡有多少條大魚？','How many large fish were in the net Peter brought ashore?']
const quiz = ['挪亞第二次放出哪種鳥，牠便帶回橄欖葉？','Which bird returned with an olive leaf on its second flight from the ark?']
const memory = ['書','日','傘','花','星','月','信','琴','心']
const seal = (label=tr('確認送出','Submit')) => '<button class="cta" type="submit">'+label+'</button>'
const note = s=>'<p class="note">'+s+'</p>'
const big = s=>'<h2>'+s+'</h2>'
const status = s=>'<div class="status">'+s+'</div>'
function choices(items, disabled=[], cards=false){
  return items.map((item,i)=>'<button type="button" data-choice="'+i+'" aria-pressed="'+(selected===i)+'" class="option '+(cards?'face':'')+'" '+(disabled.includes(i)?'disabled':'')+'><b>'+letters[i]+'</b><span>'+item+'</span></button>').join('')
}
function list(items){
  return '<div class="list">'+items.map((pair,i)=>'<div><b>'+letters[i]+'</b><span>'+bi(...pair)+'</span></div>').join('')+'</div>'
}
function board(title,body,foot=''){
  const right=seconds[step]?'<time></time>':'THE CHOSEN NIGHT'
  return '<div class="board"><header>'+mark+'<span>'+title+'</span>'+right+'</header>'+body+'<div class="strip">'+foot+'</div></div>'
}
function showStage(){
  if(document.body.dataset.view==='phone'){stage.replaceChildren();return}
  let body
  const waiting = paused?'已暫停 · Paused':locked?'已收件 · Received':'等待手機作答 · Answer on your phone'
  const left = '<span>雙端預演　/　DEMO</span>'
  switch(step){
    case 0:
      body='<div class="poster"><div><span class="brand">'+emblem+' Campus Fellowship</span><section><h1>天選之夜</h1><div class="wordmark">THE CHOSEN NIGHT</div></section><div class="join"><span>'+bi('預演房間','Demo room')+'</span><strong>407 216</strong></div></div>'+art+'</div>';break
    case 1:
      body='<div class="poster story"><div>'+mark+big(bi(...story[phase]))+'<div class="wordmark">THE CHOSEN NIGHT</div></div>'+art+'</div>';break
    case 2:
      body=board('秘密任務　/　SECRET MISSION',big(bi('在手機上選一個秘密任務','Choose a secret mission on your phone'))+'<p>'+bi('留到最後一刻，再看誰完成了任務。','Your mission will be settled at the end.')+'</p>',left+waiting);break
    case 3:
      body=board('透視方塊　/　CUBE COUNT','<section><div>'+big(bi('一共有幾顆方塊？','How many cubes are there?'))+'<p>'+bi('藏起來的也要算。','Include the hidden ones.')+'</p></div><canvas width="680" height="680"></canvas></section>',left+waiting);break
    case 4:body=board('選邊站　/　TAKE A SIDE',big(bi(...quote))+list(age),left+waiting);break
    case 5:case 10:{
      const first=step===5
      body=board('揭曉　/　REVEAL','<div class="answer">'+(first?'B　亞倫 / Aaron':'C　153 條 / 153 fish')+'</div>'+big(first?bi('摩西 80 歲，亞倫大他 3 歲。','Moses was 80. Aaron was 83.'):bi('網裡有 153 條大魚，網卻沒有破。','There were 153 large fish, yet the net did not tear.')), (first?'出埃及記 7:7　/　Exodus 7:7':'約翰福音 21:11　/　John 21:11')+'<span>NIV</span>');break
    }
    case 6:
      body=board('瞬間記憶　/　FLASH MEMORY',phase?big(bi('雨傘原本在哪一格？','Which square held the umbrella?')):'<section><div>'+big(bi('記住九個位置','Remember the nine positions'))+'</div><div class="memory">'+memory.map((v,i)=>'<b>'+v+'<span class="en">'+['Book','Sun','Umbrella','Flower','Star','Moon','Letter','Piano','Heart'][i]+'</span></b>').join('')+'</div></section>',left+(phase?waiting:'由左至右 1–9 · Read across'));break
    case 7:
      body=board('席位爭奪　/　LIMITED SEATS',big(phase?bi('改選，還是留在原區？','Switch or stay?'):bi('超過名額，該區全員零分。','Over capacity? Everyone there scores zero.'))+'<p>'+(phase?'首輪人數 / First picks':'名額 / Capacity')+'</p><p style="font-size:3.5cqw">'+(phase?'A　5　　 B　3　　 C　6　　 D　12　　 E　4':'A　2　　 B　4　　 C　6　　 D　10　　 E　∞')+'</p>', '30 人示例 / Sample of 30　'+waiting);break
    case 8:
      body=board('隊長選秀　/　TEAM DRAFT',big(bi('輪到 A 隊選人','Team A is on the clock'))+'<p class="data">A → B → C → D → E → F</p>',left+'第 1 輪 / Round 1');break
    case 9:body=board('經文解碼　/　BIBLE CLUES',big(bi(...catchQ))+list(fish),left+waiting);break
    case 11:body=board('能力三選一　/　PICK A CARD',big(bi('答對的隊伍，請在手機上選一張。','Teams with a correct answer, pick one card on your phone.')),left+'隊長確認 / Captains confirm');break
    case 12:body=board('名畫追焦　/　ART IN FOCUS','<section><div>'+big(bi('畫面上有幾張牌？','How many cards can you see?'))+'<p class="data" id="value"></p></div><canvas width="600" height="600"></canvas></section>',left+'示意圖 / Sample artwork');break
    case 13:body=board('傳畫接力　/　DRAWING RELAY',big(bi('第一棒，請看自己的手機。','First artists, check your phones.'))+'<p>'+bi('只能畫，不能寫字或數字。','Pictures only. No letters or numbers.')+'</p>',left+waiting);break
    case 14:body=board('全能挑戰　/　MIXED CHALLENGE',big(bi(...quiz))+list(mixed),left+waiting);break
    case 15:body=board('最後抉擇　/　FINAL CALL',big(bi('你願意投入多少積分？','How many points will you put at risk?'))+'<p>'+bi('同時決定，稍後揭曉。','Choose privately. Results follow.')+'</p>',left+waiting);break
    case 16:body=board('今夜揭榜　/　FINAL RESULTS',big(bi('今晚的最終排名','Final standings'))+'<p class="data">1　Kai　'+(520+risk)+'</p><p>2　Jo　490　　　3　Sam　470</p>',left+'示例排名 / Sample ranking')
  }
  stage.innerHTML=body
}
function playerBody(){
  const pick=(q,items,disable=[])=>big(q)+choices(items.map(x=>tr(...x)),disable)+seal()
  const number=q=>big(q)+'<input aria-label="Answer" type="number" inputmode="numeric" required min="1" max="'+(step===6?9:99)+'">'+seal()
  if(step===0)return joined?big(tr('已加入預演','Ready'))+status(tr('等待主持人播放開場','Waiting for the host')):
    '<label>語言 / Language<select id="language"><option>繁體中文</option><option>English</option></select></label><label>'+tr('暱稱','Nickname')+'<input id="nick" required maxlength="12" placeholder="'+tr('輸入試玩暱稱','Demo nickname')+'"></label><label>'+tr('性別（平衡分隊用）','Gender for team balance')+'<select id="gender" required><option value="">'+tr('請選擇','Choose')+'</option><option value="m">'+tr('男','Male')+'</option><option value="f">'+tr('女','Female')+'</option></select></label>'+seal(tr('加入預演','Join demo'))
  if(locked)return big(tr('已收到','Received'))+note(tr('已鎖定本次選擇。','Your choice is locked.'))+status(tr('請看大螢幕','Look at the big screen'))
  switch(step){
    case 1:return big(tr('請看大螢幕','Watch the screen'))+note(tr(...story[phase]))
    case 2:return pick(tr('選擇秘密任務','Choose a mission'),[['觀察者 · 方塊、記憶各對至少一半','Observer · Get at least half right in both Cube and Memory'],['冒險者 · 得分兩次，至少一次在 A 或 B 區','Explorer · Score twice, once in A or B']])
    case 3:return number(tr('方塊總數','Total cubes'))
    case 4:return pick(tr(...quote),age)
    case 5:case 10:{
      const first=step===5,i=first?ageChoice:fishChoice
      return big(i<0?tr('答案揭曉','Reveal'):i===(first?1:2)?tr('答對了','Correct'):tr('這次答錯了','Incorrect'))+'<p>'+ (first?tr('亞倫 83 歲，摩西 80 歲。','Aaron was 83. Moses was 80.'):tr('153 條大魚，網卻沒破。','153 large fish, yet the net held.'))+'</p>'+note(first?tr('出埃及記 7:7','Exodus 7:7'):tr('約翰福音 21:11','John 21:11'))}
    case 6:return phase?number(tr('雨傘在哪一格？','Which square held the umbrella?')):big(tr('先記住投影上的圖案','Study the screen'))
    case 7:return pick(phase?tr('最後選擇','Final pick'):tr('選一區','Choose a zone'),ports)
    case 8:return pick(tr('A 隊 · 選擇隊員','Team A · Draft a player'),[['Jo','Jo'],['Sam','Sam'],['Lee · 比例限制','Lee · Balance limit']],[2])
    case 9:return pick(tr(...catchQ),fish)
    case 11:return teamRight===false?big(tr('這次未獲得抽卡資格','No card this round')):big(tr('替全隊選一張','Pick one for the team'))+choices(dealt.map(i=>{const [z,e,a,b]=abilities[i];return '<strong>'+tr(z,e)+'</strong>'+tr(a,b)}),[],true)+seal()
    case 12:return fixedTier===null?big(tr('認出來了嗎？','Recognize it?'))+note(tr('鎖定後有 5 秒作答，請勿透露答案。','You have 5 seconds to answer after locking.'))+'<button type="button" class="cta" id="freeze"></button>':note(tr('鎖定分數','Locked points')+' · '+(100-fixedTier*10))+pick(tr('畫面上有幾張牌？','How many cards were there?'),[['三張','Three'],['一張','One'],['兩張','Two'],['四張','Four']])
    case 13:return big(tr('畫題：鴿子','Draw a dove'))+'<canvas width="500" height="500"></canvas><button type="button" id="clear">'+tr('清除','Clear')+'</button>'+seal(tr('交給下一棒','Pass it on'))
    case 14:{
      const info=card<0?'':used?note(card===1?tr('牠有翅膀','It has wings.'):retry?tr('再試一次','Try again'):tr('能力已啟用','Ability active')):'<button type="button" class="option" id="use">'+tr('使用 · ','Use · ')+tr(...abilities[card])+'</button>'
      return info+pick(tr(...quiz),mixed,used&&card===0?[0]:used&&card===3?[0,3]:[])}
    case 15:return pick(tr('投入比例 · 520 分','Stake · 520 points'),['0%','20%','50%'].map(x=>[x,x]))
    case 16:return big(tr('示例戰績','Sample score'))+'<p>520 + '+risk+' = '+(520+risk)+'</p>'+note(tr('示範抽到加成，未合併前面試答成績。','Sample win. Practice answers are excluded.'))+seal(tr('回到集合','Restart'))
  }
}
function drawPad(){
  const pad=$('#player canvas')
  if(!pad)return
  const ctx=pad.getContext('2d')
  ctx.lineWidth=6;ctx.lineJoin=ctx.lineCap='round'
  const redraw=()=>{
    ctx.clearRect(0,0,500,500)
    for(const line of paths){
      ctx.beginPath()
      for(const p of line)ctx.lineTo(...p)
      ctx.stroke()
    }
  }
  function add(e){
    const rect=pad.getBoundingClientRect()
    paths.at(-1).push([(e.clientX-rect.x)*500/rect.width,(e.clientY-rect.y)*500/rect.height])
    redraw()
    $('#player .cta').disabled=paths.every(line=>line.length<2)
  }
  pad.onpointerdown=e=>{if(!paused&&e.isPrimary){pad.setPointerCapture(e.pointerId);paths.push([]);add(e)}}
  pad.onpointermove=e=>{if(!paused&&pad.hasPointerCapture(e.pointerId))add(e)}
  $('#clear').onclick=()=>{paths=[];redraw();$('#player .cta').disabled=true}
  redraw()
  $('#player .cta').disabled=paths.every(line=>line.length<2)
}
function renderPhone(){
  if(document.body.dataset.view==='stage'){phone.replaceChildren();return}
  phone.lang=en?'en':'zh-Hant'
  const expired=seconds[step]&&elapsed>=phoneLimit()&&!locked
  const title=step===0?'<span class="brand">'+emblem+' Campus Fellowship</span>':document.body.dataset.view==='phone'?'<h1>'+mark+'</h1>':mark
  phone.innerHTML='<header>'+title+'<button id="toggle">'+tr('English','繁體中文')+'</button></header>'+
    (step===0?'<div class="poster"><div><section><h1>天選之夜</h1><div class="wordmark">THE CHOSEN NIGHT</div></section></div>'+art+'</div>':'')+
    '<form><small>'+tr('單機預演','Offline demo')+'　407 216　<time></time></small>'+
    (paused?big(tr('主持人已暫停','Paused')):expired?big(tr('時間到','Time is up')):playerBody())+'</form>'
  const form=$('form')
  const change=()=>{en=!en;renderPhone()}
  $('#toggle').onclick=change
  if($('#nick')){
    $('#language').selectedIndex=+en;$('#language').onchange=change
    $('#nick').value=nameValue;$('#nick').oninput=e=>{nameValue=e.target.value}
    $('#gender').value=gender;$('#gender').onchange=e=>gender=e.target.value
  }
  if($('#freeze'))$('#freeze').onclick=()=>{fixedTier=tier();lockedAt=elapsed;renderPhone()}
  if($('#use'))$('#use').onclick=()=>{used=true;selected=-1;renderPhone()}
  const options=[...form.querySelectorAll('[data-choice]')]
  if(options.length){
    form.querySelector('.cta').disabled=selected<0
    options.forEach((el,i)=>el.onclick=()=>{
      selected=i
      options.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)))
      form.querySelector('.cta').disabled=false
    })
  }
  const num=form.querySelector('input[type=number]')
  if(num){num.value=draft;num.oninput=e=>draft=e.target.value}
  drawPad()
  form.onsubmit=e=>{
    e.preventDefault()
    if(locked||paused||expired)return
    if(step===16){go(0);return}
    if(step===0){
      if(!nameValue.trim())return $('#nick').focus()
      joined=true
    }else{
      if(step===4)ageChoice=selected
      if(step===9){fishChoice=selected;teamRight=selected===2}
      if(step===11)card=dealt[selected]
      if(step===14&&card===2&&used&&!retry&&selected!==1){retry=true;selected=-1;renderPhone();return}
      if(step===15)risk=[0,104,260][selected]
      locked=true
    }
    render()
  }
  phone.scrollTop=0
}
function cubes(canvas){
  // Orthographic projection. Sort by depth, then draw the two outward faces and top.
  const c=canvas.getContext('2d'),a=matchMedia('(prefers-reduced-motion: reduce)').matches ? .6 : .55+elapsed*.24
  const x=Math.cos(a),y=Math.sin(a)
  const project=([u,v,h])=>[340+100*(u*x-v*y),415+47*(u*y+v*x)-88*h]
  function face(color,points){
    c.beginPath();for(const point of points)c.lineTo(...project(point))
    c.closePath();c.fillStyle=color;c.fill();c.stroke()
  }
  c.clearRect(0,0,680,680);c.lineWidth=3;c.strokeStyle='#091327'
  const blocks=[]
  ;[1,1,1,2,3,1,1,2,1].forEach((n,i)=>{
    for(let h=0;h<n;h++)blocks.push([i%3-1.5,Math.floor(i/3)-1.5,h])
  })
  blocks.sort(([u,v,h],[s,t,k])=>h-k||(u-s)*y+(v-t)*x)
  for(const [u,v,h] of blocks){
    const r=u+Number(y>0),s=v+Number(x>0)
    face('#7399b1',[[r,v,h],[r,v+1,h],[r,v+1,h+1],[r,v,h+1]])
    face('#d6a356',[[u,s,h],[u+1,s,h],[u+1,s,h+1],[u,s,h+1]])
    face('#fff8e9',[[u,v,h+1],[u+1,v,h+1],[u+1,v+1,h+1],[u,v+1,h+1]])
  }
}
const tier=()=>Math.min(7,Math.floor(elapsed/2))
function phoneLimit(){
  return step===12&&fixedTier!==null ? lockedAt+5 : seconds[step]
}
function tick(now){
  frame=requestAnimationFrame(tick)
  if(!seconds[step]){cancelAnimationFrame(frame);return}
  if(paused)return
  elapsed+=Math.max(0,now-lastTick)/1000;lastTick=Math.max(now,lastTick)
  if(step===1&&elapsed>=12)return go(2)
  const nextPhase=step===1?Math.floor(elapsed/4):Number(step===6&&elapsed>=12||step===7&&elapsed>=15)
  if(phase!==nextPhase){phase=nextPhase;locked=false;render()}
  if(step===12&&elapsed>=phoneLimit()&&$('#player .cta')&&!locked)renderPhone()
  const remaining=Math.max(0,Math.ceil(Math.max(seconds[step],phoneLimit())-elapsed))
  if(!remaining){renderPhone();cancelAnimationFrame(frame);$('#pause').disabled=true}
  const boundary=step===6&&!phase?12:step===7&&!phase?15:seconds[step]
  for(const clock of document.querySelectorAll('time')){
    const limit=step===12&&clock.closest('#player')?phoneLimit():boundary
    const value=Math.max(0,Math.ceil(limit-elapsed))+'s'
    if(clock.textContent!==value)clock.textContent=value
  }
  if(step===3&&$('#stage canvas'))cubes($('#stage canvas'))
  if(step===12&&image.naturalWidth){
    const n=tier(),pts=100-n*10
    const canvas=$('#stage canvas')
    if(canvas&&canvas.dataset.level!==String(n)){
      const ctx=canvas.getContext('2d')
      canvas.dataset.level=String(n)
      const temp=document.createElement('canvas')
      temp.width=temp.height=[8,12,20,32,48,80,128,600][n]
      temp.getContext('2d').drawImage(image,0,0,temp.width,temp.height)
      ctx.imageSmoothingEnabled=false;ctx.drawImage(temp,0,0,600,600)
      $('#value').textContent=pts+' pts'
    }
    if($('#freeze'))$('#freeze').textContent=tr('鎖定 ','Lock ')+pts+' pts'
  }
}
function render(){
  showStage();renderPhone()
  if(step===3&&$('#stage canvas'))cubes($('#stage canvas'))
  $('#pause').textContent=paused?'繼續':'暫停'
  $('#pause').disabled=!seconds[step]||elapsed>=seconds[step]
  $('#next').textContent=step===16?'重新預演':step===0?'播放開場':step===1?'略過片頭':'下一幕 →'
  document.body.classList.toggle('paused',paused)
}
function go(i){
  cancelAnimationFrame(frame)
  step=i;picker.selectedIndex=i
  locked=paused=used=retry=false;selected=-1;elapsed=phase=0;paths=[];draft='';fixedTier=null
  if(i===0){joined=false;card=fishChoice=ageChoice=-1;teamRight=null;risk=0;nameValue=gender=''}
  if(i===4)ageChoice=-1
  if(i===9){teamRight=false;fishChoice=card=-1}
  if(i===11){card=-1;dealt=[0,1,2,3];dealt.splice(Math.floor(Math.random()*4),1)}
  lastTick=performance.now();render();frame=requestAnimationFrame(tick)
}
function view(mode){
  $('#view').value=mode
  document.body.dataset.view=mode
  render()
}
picker.replaceChildren(...scenes.map((s,i)=>new Option(s,i)))
picker.onchange=()=>go(picker.selectedIndex)
$('#view').onchange=e=>view(e.target.value)
$('#next').onclick=()=>go((step+1)%scenes.length)
$('#pause').onclick=()=>{paused=!paused;lastTick=performance.now();render()}
$('#full').onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen()
  view('stage')
  $('#full').blur()
  try{
    if(stage.requestFullscreen){await stage.requestFullscreen();return}
  }catch(e){console.warn('Full screen unavailable; using window. '+e.message)}
  document.body.classList.add('window-stage')
  $('#leave').hidden=false
}
function leaveStage(){
  document.body.classList.remove('window-stage')
  $('#leave').hidden=true
}
$('#leave').onclick=leaveStage
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')leaveStage()
  if(e.repeat||e.target.matches('input,select,textarea,button')&&!document.fullscreenElement)return
  if(e.key===' '||e.key==='ArrowRight'){e.preventDefault();$('#next').click()}
  if(e.key.toLowerCase()==='p')$('#pause').click()
})
view(innerWidth<960?'phone':'pair')
go(0)
