// Offline design review. Render the real UI without opening a room, audio or a timer.
import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const js = await build({ bundle:true, write:false, minify:true, stdin:{resolveDir:process.cwd(),contents:`
import { orderSets, orderRound } from './src/order.js'
import { orderStage, orderPhone, bindOrder } from './src/order-view.js'

const $ = selector => document.querySelector(selector)
const form = $('form')
const options = ['票價','3C','誰早到','出生順序','行星','聖經卷序']
const layouts = [[2,0,3,1],[3,2,0,1],[1,3,2,0],[2,3,1,0],[1,2,0,3],[3,0,2,1]]
let index = 0, selection = [], result = false, en = false
function render(){
  const sample = index < 0
  const round = sample ? {} : orderRound(orderSets[index], () => layouts[index].slice())
  const s = { puzzle:round.puzzle, explain:sample, phase:result?'result':'play', can:!result }
  if(result){
    s.solution = round
    s.pick = selection.length===4 ? selection : undefined
  }
  $('#topics').innerHTML = ['玩法示範',...options].map((name,i) =>
    '<button aria-pressed="'+ (index===i-1) +'" data-go="'+(i-1)+'">'+name+'</button>').join('')
  $('#number').textContent = sample?'示範題':(index+1)+' / '+orderSets.length
  $('#show').textContent = sample ? '開始試排' : result ? '再排一次' : '揭曉答案'
  $('#next').textContent = index===5?'回第一題 ↺':'下一題 →'
  $('#stage-body').innerHTML = orderStage(s)
  $('#round').textContent = sample?'玩法示範':(result?'正確順序':'作答時間 16 秒')
  $('#language').textContent = en ? '繁中':'English'
  form.innerHTML = orderPhone(s,en)
  if(!sample && !result) bindOrder(form, selection, en, () => {result=true; render()})
}
function choose(i){
  index=i
  selection=[]
  result=false
  render()
}
$('#topics').onclick = e => { if(e.target.dataset.go) choose(Number(e.target.dataset.go)) }
$('#language').onclick = () => { en=!en; render() }
$('#next').onclick = () => choose((index+1)%orderSets.length)
$('#show').onclick = () => { if(index<0||result) choose(Math.max(0,index)); else {result=true; render()} }
render()
`}})
const css = await Promise.all(['prototypes/v2/stage.css','src/style.css','src/order.css'].map(file=>readFile(file,'utf8')))
const page = `<!doctype html>
<html lang="zh-Hant">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>天選之夜｜誰排第一？</title>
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
</style>
<div class="review">
  <div>
    <div class="preview-head"><strong>天選之夜　✦　誰排第一？</strong><span>無聲預覽　·　手動換題</span></div>
    <div id="stage"><div class="board">
      <header><span>天選之夜　／　開場破冰</span><b id="number"></b></header>
      <div id="stage-body"></div>
      <div class="preview-foot"><span>暖身不計分</span><span id="round"></span></div>
    </div></div>
    <div class="preview-nav"><div id="topics"></div>
      <div class="preview-buttons"><button id="show">揭曉答案</button><button id="next">下一題 →</button></div>
    </div>
  </div>
  <aside id="player">
    <div class="review-label"><strong>手機試排</strong><button id="language">English</button></div>
    <form data-kind="order"></form>
  </aside>
</div>
<script>${js.outputFiles[0].text}</script></html>`
await mkdir('output/playwright/order',{recursive:true})
await writeFile('output/playwright/order/誰排第一.html',page)
