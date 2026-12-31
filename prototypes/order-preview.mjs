// The review page embeds only the tracks it plays. No room or network is needed.
import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { orderVoice } from '../src/order.js'
import clips from '../src/audio/zh.json' with { type:'json' }

const banks = new Set(Object.values(orderVoice).flat().map(text => 'zh' + clips[text][0]))
const audio = {}
for (const name of ['cues','music-puzzle',...banks]) {
  audio[name] = 'data:audio/mpeg;base64,' + await readFile('src/audio/'+name+'.mp3','base64')
}

const js = await build({ bundle:true, write:false, minify:true, stdin:{resolveDir:process.cwd(),contents:`
import { orderSets, orderRound } from './src/order.js'
import { orderStage, orderPhone, bindOrder } from './src/order-view.js'
import { soundDesk } from './src/sound.js'
import { timeline } from './src/conductor.js'

const $ = selector => document.querySelector(selector)
const form = $('form')
const options = ['入房','票價','3C','漢堡','舊約','數量']
const layouts = [[2,0,3,1],[3,2,0,1],[1,3,2,0],[2,3,1,0],[1,2,0,3],[3,0,2,1]]
const rounds = orderSets.map((set,i) => ({kind:'order', ...orderRound(set, () => layouts[i].slice())}))
let index=-1, selection=[], en=false, desk, timer, seq=0, started, running=false, state
function phone(){
  $('#language').textContent = en ? '繁中':'English'
  form.onsubmit=null
  form.innerHTML = orderPhone(state,en)
  if(state.can) bindOrder(form,selection,en, pick=>{
    desk.sent(true)
    state.pick=pick
    state.can=false
    phone()
  })
}
function stop(){
  clearInterval(timer)
  running=false
  desk?.stop()
  $('#listen').textContent='▶ 從頭播放'
  $('#round').textContent='播放結束'
  $('#clock').textContent='結束'
  state.can=false
  if(!state.solution){state.paused=true;phone()}
}
function show(i,phase='play'){
  clearInterval(timer)
  if(!desk) desk=soundDesk(false,()=> (performance.now()-started)/1000,${JSON.stringify(audio)})
  running=true
  index=i
  if(phase==='play') selection=[]
  const demo=i===-1, result=phase==='result', round=rounds[Math.max(0,i)]
  const pick=phase!=='play' ? state?.pick : undefined
  state={seq:++seq,kind:'order',scoringVersion:10,orderAudio:true,total:1,
    phase,brief:demo,explain:demo,puzzle:round.puzzle,can:!demo && phase==='play',pick,
    solution:result ? round : undefined}
  const slide=timeline(state,round,0,1)
  const ms=slide?.ms??16000
  const label=demo?'玩法示範':result?'正確順序':phase==='sealed'?'準備揭曉':'作答時間'
  $('#topics').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.go===i)))
  $('#number').textContent=demo?'示範題':(i+1)+' / 6'
  $('#stage-body').innerHTML=orderStage(state)
  $('#listen').textContent='■ 停止播放'
  $('#show').textContent=demo?'開始試排':result?'再排一次':'直接揭曉'
  $('#next').textContent=i===5?'回第一題 ↺':'下一題 →'
  phone()
  started=performance.now()
  desk.sync(state)
  let last=started
  function tick(){
    const now=performance.now()
    if(slide && !desk.narrate(slide.voice,now-started)) started+=now-last
    last=now
    const left=Math.max(0,ms-(now-started))
    const clock=label+'　'+Math.ceil(left/1000)+' 秒'
    $('#clock').textContent=$('#round').textContent=clock
    $('.review').style.setProperty('--remain',left/ms)
    if(!slide) desk.tick(left)
    if(!left){
      if(demo) show(0)
      else if(result) i===5 ? stop() : show(i+1)
      else show(i,phase==='sealed'?'result':'sealed')
    }
  }
  timer=setInterval(tick,60)
  tick()
}
$('#topics').innerHTML=['示範',...options].map((name,i)=>
  '<button aria-pressed="'+(i===0)+'" data-go="'+(i-1)+'">'+name+'</button>').join('')
$('#topics').onclick=e=>{if(e.target.dataset.go) show(+e.target.dataset.go)}
$('#language').onclick=()=>{en=!en;phone()}
$('#next').onclick=()=>show((index+1)%6)
$('#show').onclick=()=>{if(index<0||state.solution) show(Math.max(0,index));else show(index,'result')}
$('#listen').onclick=()=>running?stop():show(-1)
$('#again').onclick=()=>show(index,state.solution?'result':'play')
form.addEventListener('click',e=>{
  if(e.target.closest('.ord-option,.ord-clear')) desk?.glass(650+selection.length*85,0,.6)
})
state={explain:true}
$('#stage-body').innerHTML=orderStage(state)
phone()
`}})
const css = await Promise.all(['prototypes/v2/stage.css','src/style.css','src/order.css'].map(file=>readFile(file,'utf8')))
const page = `<!doctype html>
<html lang="zh-Hant">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>天選之夜｜黃金估價師</title>
<style>
${css.join('\n')}
body { background:#040a15; color:var(--paper); margin:0; overflow:auto; font-family:var(--live) }
.review { margin:auto; max-width:1700px; display:grid; grid-template-columns:minmax(0,1fr) clamp(325px,27vw,410px); gap:26px; padding:24px 3vw; min-height:100dvh; align-items:center }
#stage { width:100%; aspect-ratio:16/9; border-radius:18px; box-shadow:0 0 0 1px #304466; height:auto; position:relative }
#stage .board { padding:3cqw 4cqw }
#stage .board header { font-size:1.75cqw; display:flex; justify-content:space-between }
#stage-body { flex:none }
.review #player { position:relative; width:100%; height:auto; flex:none; max-width:none; min-height:0; box-shadow:0 0 0 1px #3c5074, inset 0 0 0 5px #090d16; border-radius:25px; padding:8px 5px 12px; background:#0c1a31; color:var(--paper) }
.review #player form { padding:12px 14px 0; margin:0 }
.preview-head, .preview-nav, .preview-buttons, #topics { display:flex; align-items:center; gap:10px; flex-wrap:wrap; justify-content:space-between }
.preview-head { margin-bottom:17px; font-size:14px; color:#bdcde5 }
.preview-head strong { color:#ffdc9a; font-size:19px }
.preview-nav { margin-top:20px }
.preview-buttons { margin-left:auto }
#topics { gap:4px; justify-content:flex-start }
.review button:not(.ord-option,.ord-submit,.ord-clear) { background:#1a2940; color:#d7e1ef; border-radius:8px; min-height:40px; padding:8px 11px; font-size:15px; font-weight:650 }
#topics button[aria-pressed=true], .review #next { background:#f2cc88; color:#081225 }
#player .review-label { display:flex; align-items:center; justify-content:space-between; padding:3px 14px 9px; border-bottom:1px solid #364562 }
#player .review-label strong { font-size:16px }
.review #language { font-size:13px }
#stage .preview-foot { font-size:1.5cqw; color:var(--blue); display:flex; justify-content:space-between; border-top:1px solid #59718f; padding-top:1.1cqw }
@media (max-width:950px) {
  .review { max-width:720px; display:flex; flex-direction:column; padding:15px; justify-content:center; gap:15px }
  .review>div { width:100% }
  .review #player { max-width:420px }
  .preview-head { margin-bottom:12px }
}
@media (max-width:575px) {
  #stage { display:none }
  .review { gap:10px; padding:10px; min-height:0 }
  #topics { display:flex; flex-wrap:nowrap; overflow:auto; width:100%; padding-bottom:3px }
  #topics button { flex:none }
  .preview-nav { margin-top:0; gap:3px }
  .review button:not(.ord-option,.ord-submit,.ord-clear) { min-height:34px; padding:6px 9px; font-size:14px }
  .preview-head { margin-bottom:5px; font-size:12px }
  .review #player { padding:3px 0 }
  .review #language { padding:2px 8px; min-height:34px }
  .review #player .review-label { padding-bottom:5px }
  .preview-head strong { font-size:16px }
}
#stage .preview-foot { position:relative }
#stage .preview-foot:before { content:''; position:absolute; top:-1px; left:0; width:100%; height:3px; background:#91e3d0; transform:scaleX(var(--remain,0)); transform-origin:left }
.review #listen { background:#91e3d0; color:#081225; font-weight:800 }
.review #clock { font-variant-numeric:tabular-nums }
.review .preview-head { gap:6px }
.review button[data-go] { min-height:36px; padding:6px 9px }
@media(max-width:575px) {
  .review .preview-head strong { font-size:0 }
  .review .preview-head strong:after { content:'黃金估價師'; font-size:15px }
  .review #listen { font-size:13px; min-height:32px; padding:5px 7px }
  .review #topics { justify-content:space-between; padding-bottom:0; gap:2px }
  .review button[data-go] { padding:5px; font-size:13px; min-height:32px; flex:1 }
  .review .preview-buttons { width:100%; gap:4px }
  .review .preview-buttons button { flex:1; padding:4px; font-size:13px }
}
</style>
<div class="review">
  <div>
    <div class="preview-head"><strong>天選之夜　✦　黃金估價師</strong><span><span id="clock">有聲預覽</span>　<button id="listen">▶ 播放全六題</button></span></div>
    <div id="stage"><div class="board">
      <header><span>黃金估價師　／　四張牌排順序</span><b id="number">示範題</b></header>
      <div id="stage-body"></div>
      <div class="preview-foot"><span>暖身不計分</span><span id="round">按播放聽示範，或直接選題</span></div>
    </div></div>
    <div class="preview-nav"><div id="topics"></div>
      <div class="preview-buttons"><button id="again">重播</button><button id="show">開始試排</button><button id="next">下一題 →</button></div>
    </div>
  </div>
  <aside id="player">
    <div class="review-label"><strong>手機試排</strong><button id="language">English</button></div>
    <form data-kind="order"></form>
  </aside>
</div>
<script>${js.outputFiles[0].text}</script></html>`
await mkdir('output/playwright/order',{recursive:true})
await writeFile('output/playwright/order/黃金估價師－有聲版.html',page)
