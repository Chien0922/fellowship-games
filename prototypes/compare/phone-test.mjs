// Run from the A worktree with one paired iPhone connected via USB.
// Mac plays the host. Both player documents and every submission run in Safari on the device.
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { WebSocket, WebSocketServer } from 'ws'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { acceptPrompts } from '../../tests/signaling.mjs'

const manual = process.argv[2] === '--play'
const port = Number(process.argv[3])
if (manual) assert([4310,4320].includes(port))
const devices = JSON.parse(execFileSync('xcrun',
  ['devicectl','list','devices','--timeout','8','--json-output','-'],
  {encoding:'utf8',timeout:12000,stdio:['ignore','pipe','pipe']})).result.devices.filter(d=>
    d.hardwareProperties.deviceType==='iPhone' && d.connectionProperties.transportType==='wired' &&
    d.connectionProperties.pairingState==='paired' && d.deviceProperties.developerModeStatus==='enabled')
assert.equal(devices.length,1,'請用 USB 連接一支已配對並啟用開發者模式的 iPhone')
const device = devices[0].identifier
function control(...args) {
  return execFileSync('xcrun',['devicectl','device',...args.slice(0,2),'--device',device,'--timeout','8',...args.slice(2)],{encoding:'utf8',timeout:12000})
}
const info = control('info','details')
assert(info.includes('Transport Type: wired'))
const remote = info.match(/Tunnel IP Address: ([a-f0-9:]+)/i)?.[1]
assert(remote?.endsWith('::1'))
const local = remote.slice(0,-1)+'2'
assert(Object.values(networkInterfaces()).flat().some(n=>n.address===local && !n.internal))
const address = port => 'http://['+local+']:'+port
const browser = await chromium.launch({channel:'chromium',headless:!manual})
const servers=[]
let site, room, seats, failures
function player(i) {
  const $ = sel=>document.querySelector(sel)
  const report = data=>fetch('/trace',{method:'POST',body:JSON.stringify(data),signal:AbortSignal.timeout(5000)}).catch(console.error)
  addEventListener('error',e=>report({error:e.message}))
  addEventListener('DOMContentLoaded',()=>{
    report({width:innerWidth,height:innerHeight,touch:navigator.maxTouchPoints})
    const form = $('form')
    form.nick.value=i===1?'Iris':'Leo'
    form.gender.value=i===1?'f':'m'
    form.querySelector('.cta').click()
    let sent='', ended=false, lobby=false, side=false, answer=false
    const timer=setInterval(()=>{
      const f=$('form')
      if(!lobby && $('#lobby')){lobby=true;report({lobby})}
      if(!f?.dataset.seq)return
      const {seq,kind,phase}=f.dataset
      if(!answer && kind==='side' && phase==='result' && $('.facts')){
        answer=true;report({answer})
      }
      if(kind==='end' && !ended && $('.ranks div')){
        ended=true
        report({ranks:[...document.querySelectorAll('.ranks div')].map(r=>[...r.firstChild.textContent.split('　'),r.lastChild.textContent])})
        clearInterval(timer)
        return
      }
      if(phase!=='play'||sent===seq)return
      if($('#freeze')) {$('#freeze').click();return}
      if(!$('#submit'))return
      if($('#value')){
        $('#value').value='12'
        $('#value').dispatchEvent(new Event('input'))
      }else{
        const choices=[...document.querySelectorAll('[data-i]:not(:disabled)')]
        if(!choices.length)return
        choices[(i-1)%choices.length].click()
      }
      if(!$('#submit') || $('#submit').disabled)return
      if(kind==='side' && !side){
        side=true
        report({side,reading:!!$('.reading'),selected:!!$('[aria-pressed=true][data-i]'),overflow:document.documentElement.scrollWidth>innerWidth})
      }
      sent=seq
      $('#submit').click()
      report({sent,kind})
    },100)
  })
}
function shell() {
  return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>天選之夜 · iPhone</title>
  <style>body{margin:0;background:#10121a}iframe{position:absolute;top:48px;left:0;width:100%;height:calc(100dvh - 48px);border:0;background:#10121a}
  iframe[inert]{opacity:0;pointer-events:none}nav{height:48px;display:flex;justify-content:center;align-items:center;gap:12px}
  button{font:bold 15px system-ui;border:none;background:#363644;color:white;border-radius:28px;padding:7px 20px}
  [aria-pressed=true]{background:#fff1ce;color:#161618}</style>
  <nav><button aria-pressed="true">玩家 1</button><button aria-pressed="false">玩家 2</button></nav>`+
  [4361,4362].map((p,i)=>'<iframe '+(i?'inert':'')+' title="玩家 '+(i+1)+'" src="'+address(p)+'/?room='+room+'"></iframe>').join('')+
  `<script>const buttons=[...document.querySelectorAll('button')]
    buttons.forEach((b,i)=>b.onclick=()=>document.querySelectorAll('iframe').forEach((f,j)=>{
      f.inert=i!==j
      buttons[j].setAttribute('aria-pressed',String(i===j))
    }))</script></html>`
}
async function create(port) {
  const seat=port-4360
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    if(req.socket.remoteAddress!==remote || !req.headers['user-agent']?.includes('iPhone'))return res.writeHead(403).end()
    if(!seat) return res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(shell())
    if(!manual && req.url==='/trace' && req.method==='POST'){
      let str=''
      for await(const part of req) {str+=part;if(str.length>4096)return res.writeHead(413).end()}
      try{
        const msg=JSON.parse(str)
        if(msg.error)failures.push(msg.error)
        if(msg.sent)seats[seat].submissions.add(msg.sent)
        else if(msg.ranks)seats[seat].ranks=msg.ranks
        else if(msg.width || msg.lobby || msg.answer || msg.side){
          console.log('iPhone Safari',seat,msg)
          Object.assign(seats[seat],msg)
        }
        return res.writeHead(204).end()
      }catch{return res.writeHead(400).end()}
    }
    if(req.method!=='GET'||!/^\/(?:[a-zA-Z0-9._/-]*)(?:\?[^#]*)?$/.test(req.url)||req.url.includes('..')||req.url.startsWith('//'))return res.writeHead(400).end()
    try{
      const source=await fetch(site+req.url,{signal:AbortSignal.timeout(5000)})
      let data=Buffer.from(await source.arrayBuffer())
      if(req.url.startsWith('/app.js')){
        const endpoint='wss://chosen-night-rooms.abc2225066.workers.dev'
        assert(data.includes(endpoint))
        data=data.toString().replace(endpoint,'ws://['+local+']:'+port)
      }
      if(manual && req.url.startsWith('/?room='))console.log('Safari 已載入玩家席位',seat)
      if(!manual && req.url.startsWith('/?room='))data=data.toString().replace('</body>','<script>('+player.toString()+')('+seat+')</script></body>')
      res.writeHead(source.status,{'content-type':source.headers.get('content-type')||'text/plain'}).end(data)
    }catch(e){failures.push(e.message);res.writeHead(500).end()}
  })
  const wss=new WebSocketServer({server, maxPayload:262144,verifyClient:({req,origin})=>seat>0 && req.socket.remoteAddress===remote && origin===address(port) && req.url==='/v1/'+room})
  wss.on('connection',client=>{
    const relay=new WebSocket('ws://127.0.0.1:8789/v1/'+room,{origin:site,handshakeTimeout:5000})
    let guest=false
    client.on('message',raw=>{
      const text=raw.toString()
      if(!guest && text!=='["guest"]')return client.close(4005)
      guest=true
      if(relay.readyState===0)relay.once('open',()=>relay.send(text))
      else if(relay.readyState===1)relay.send(text)
    })
    relay.on('message',raw=>{if(client.readyState===1)client.send(raw.toString())})
    for(const [from,to] of [[client,relay],[relay,client]]){
      from.on('close',()=>to.close())
      from.on('error',e=>{failures.push(e.message);to.close()})
    }
  })
  servers.push({server,wss})
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,local,resolve))
}
async function game(port) {
  site='http://127.0.0.1:'+port
  failures=[]
  seats=[null,{submissions:new Set()},{submissions:new Set()}]
  const p=await browser.newPage({viewport:manual ? null : {width:1366,height:850}})
  p.setDefaultTimeout(12000)
  p.on('pageerror',e=>failures.push(e.message))
  if(!manual)await acceptPrompts(p)
  await p.goto(site)
  await p.click('#host')
  room=await p.locator('.join code').innerText()
  console.log('Mac host',port)
  control('process','launch','--payload-url',address(4360)+'/?version='+port,'com.apple.mobilesafari')
  if(manual){
    console.log('請在 iPhone 依序切換兩個玩家加入，Mac 按開始遊戲。關閉主持視窗結束試玩。')
    await new Promise(resolve=>p.once('close',resolve))
    return
  }
  await p.waitForSelector('#start:enabled',{timeout:20000})
  await p.click('#start')
  let accepted=0, firstReading
  for(let i=0;i<135;i++){
    const {kind,phase,seq,brief}=await p.locator('#stage').evaluate(s=>({...s.dataset}))
    if(phase==='end')break
    let id
    if(phase==='result')id='next'
    else if(phase==='sealed')id='reveal'
    else if(brief==='true')id='open'
    else {
      id='close'
      if(!['intro','scene'].includes(kind)){
        if(kind==='side' && firstReading===undefined)firstReading=await p.locator('.passage .reading').isVisible()
        const count=['side','cube','first','port','stake'].includes(kind)?2:1
        try{
          await p.getByText(kind==='port'?'已回覆 '+count+' 人，未回覆留在原區':'已收 '+count+' / '+count,{exact:true}).waitFor({timeout:7500})
          accepted+=count
        }catch(e){
          console.log('waiting',kind,seq,await p.locator('.strip').innerText(),failures,seats.slice(1).map(s=>s.submissions.size))
          throw e
        }
      }
    }
    if(id==='open')console.log('opening',kind)
    if(kind==='side' && phase==='result')await delay(320)
    await p.click('#'+id)
    await p.waitForFunction(old=>{
      const d=document.querySelector('#stage')?.dataset
      return d && (d.seq!==old.seq||d.phase!==old.phase||d.brief!==old.brief||d.kind!==old.kind)
    },{seq,phase,brief,kind})
  }
  await p.waitForSelector('#stage[data-phase=end]')
  const scores=await p.locator('.places div').evaluateAll(rows=>rows.map(r=>[...r.children].map(c=>c.textContent)))
  for(let i=0;i<50 && !seats.slice(1).every(s=>s.ranks);i++)await delay(100)
  assert.equal(scores.length,2)
  for(const s of seats.slice(1)){
    assert(s.touch>0 && s.lobby && s.selected && s.reading===firstReading && s.answer && !s.overflow)
    assert.deepEqual(s.ranks,scores)
  }
  assert.deepEqual(failures,[])
  assert.equal(accepted,seats[1].submissions.size+seats[2].submissions.size)
  console.log('PASS',port,'submitted and received',accepted,'rankings 2/2, errors 0')
  await p.click('#finish')
  await p.waitForSelector('#host')
  await p.close()
}
try{
  for(const port of [4360,4361,4362])await create(port)
  if (manual) await game(port)
  else for(const version of [4310,4320])await game(version)
}finally{
  await browser.close()
  for(const {server,wss} of servers){
    for(const ws of wss.clients)ws.terminate()
    wss.close()
    server.close()
    server.closeAllConnections()
  }
}
