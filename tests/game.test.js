import test from 'node:test'
import assert from 'node:assert/strict'
import {start,advance,screen,submit,settle,validDrawing,pack,unpack} from '../src/game.js'
import {quiz,school,icons,supplies,pictures,stages} from '../src/content.js'
const fresh=(n=2,mode)=>start(Array.from({length:n},(_,i)=>({name:'小島'+i,online:true})),mode)
const unique=a=>new Set(a).size===a.length
const word=s=>typeof s==='string'&&s.trim()&&s.length<120
test('題庫格式、四選一選項和引用',()=>{
 assert.ok(quiz.length>=5&&school.length>=10&&unique([...quiz,...school].map(q=>q[0])))
 for(const [prompt,opts,ref] of [...quiz,...school]){
  assert.ok(word(prompt)&&word(ref)&&opts.length===4&&opts.every(word)&&unique(opts))
 }
 for(const [list,n] of [[icons,9],[pictures,4]])assert.ok(list.length>=n&&list.every(word)&&unique(list))
 assert.ok(supplies.length>=3&&unique(supplies.map(([name])=>name)))
 for(const [name,cost] of supplies)assert.ok(word(name)&&Number.isInteger(cost)&&cost>0&&cost<=555)
 assert.ok(stages.every(s=>s[2]>0))
})
test('2 到 40 人都能分隊，每隊至少兩人',()=>{
 for(let n=2;n<=40;n++){
  const {players}=fresh(n)
  for(const p of players)assert.ok(players.filter(x=>x.team===p.team).length>=2)
 }
 assert.throws(()=>fresh(1));assert.throws(()=>fresh(41))
})
test('重複作答、錯誤回合、時間或身份不收件',()=>{
 const g=fresh();advance(g,1)
 for(const args of [[-1,0,0,1],[0,0,0,40000],[0,1,0,1],[1,0,2,1],[1,0,null,1]])assert.equal(submit(g,...args),false)
 assert.equal(submit(g,0,0,1,5),true)
 assert.equal(submit(g,0,0,0,6),false)
 settle(g);assert.equal(submit(g,1,0,0,7),false)
})
test('完整遊戲、每一題與心願分數、只結算一次',()=>{
 const g=fresh()
 let seen=0
 while(g.phase!=='end'){
  advance(g)
  if(g.phase==='end')break
  const {kind,key,view}=g.plan[g.index]
  const send=(i,v)=>assert.ok(submit(g,i,g.index,v),kind)
  assert.equal(screen(g,0).key,undefined)
  let expected=0
  for(let i=0;i<2;i++){
   if(['wish','choice','light'].includes(kind))send(i,i)
   if(['count','memory','budget'].includes(kind))send(i,key)
   if(kind==='math'){
    const t=view.tickets
    const triples=t.flatMap(a=>t.flatMap(b=>t.map(c=>[a,b,c])))
    send(i,triples.find(v=>unique(v)&&v[0]+v[1]+v[2]===view.target))
   }
   if(kind==='quiz')send(i,key.answer)
   if(kind==='paint'){send(i,[[[10,20],[15,20]]]);assert.equal(screen(g,null).prompt,undefined)}
   if(kind==='guess'){send(i,g.guesses[i].answer);assert.equal(screen(g,null).drawing,undefined)}
  }
  expected=({wish:0,watch:0,paint:0,light:60,quiz:20})[kind]??40
  settle(g);settle(g)
  assert.deepEqual(g.rounds[seen++].gains,[expected,expected],kind)
 }
 assert.equal(seen,15)
 assert.equal(g.players[0].score,400)
})
test('大圖合法，無效或無上限的座標拒絕',()=>{
 const lines=Array.from({length:60},()=>Array.from({length:200},()=>[301,401]))
 assert.ok(validDrawing(lines))
 for(const v of [[],[[]],[[[NaN,0]]],[[[501,0]]],[...lines,...lines]])assert.ok(!validDrawing(v))
})
test('沒有人作答也可以走到終點，不會發錯分',()=>{
 const g=fresh(40)
 while(g.phase!=='end'){advance(g);settle(g)}
 assert.ok(g.players.every(p=>p.score===0))
})
test('心願只回到本人，其他玩家和投影不顯示',()=>{
 const g=fresh()
 while(g.phase!=='end'){
  advance(g)
  if(g.plan[g.index]?.kind==='wish')submit(g,0,g.index,1)
  settle(g)
 }
 assert.match(screen(g,0).players[0].wish,/彼此服事/)
 for(const viewer of [1,null])assert.equal(screen(g,viewer).players[0].wish,undefined)
})
test('每一步都存檔還原，畫面、作答和最後分數不變',()=>{
 let g=fresh(6)
 const line=i=>[[[i,20],[15,20]]]
 const restore=()=>{
  const now=Date.now()
  const views=v=>[null,0,1,5].map(i=>({...screen(v,i),left:0}))
  const before=views(g)
  const copy=unpack(JSON.parse(JSON.stringify(pack(g))),JSON.parse(JSON.stringify(g.players)),now)
  assert.deepEqual(JSON.parse(JSON.stringify(views(copy))),JSON.parse(JSON.stringify(before)))
  if(copy.phase==='play')assert.equal(copy.deadline,now+copy.plan[copy.index].seconds*1000)
  // 同一關接著結算，還原前後的得分必須相同
  if(g.phase==='play'){
   const a=structuredClone(g),b=structuredClone(copy)
   settle(a);settle(b)
   assert.deepEqual(b.rounds,a.rounds)
   assert.deepEqual(b.players,a.players)
  }
  g=copy
 }
 while(g.phase!=='end'){
  advance(g);restore()
  if(g.phase==='end')break
  const {kind,key}=g.plan[g.index]
  for(let i=0;i<5;i++){
   const v=({wish:i%2,choice:i%3,light:i%2,count:key,memory:key,budget:key,paint:line(i),guess:g.guesses?.[i].answer,quiz:key?.answer})[kind]
   if(v!==undefined)submit(g,i,g.index,v)
   if(i===2)restore()
  }
  if(g.answers.size)assert.equal(submit(g,[...g.answers.keys()][0],g.index,0),false)
  settle(g);restore()
 }
 assert.ok(g.players[0].score>200)
})
test('猜圖結束後存檔不再帶著畫作',()=>{
 const g=fresh(40)
 const drawing=Array.from({length:30},()=>Array.from({length:120},()=>[301,401]))
 let largest=0
 while(g.phase!=='end'){
  advance(g)
  if(g.plan[g.index]?.kind==='paint')for(let i=0;i<40;i++)assert.ok(submit(g,i,g.index,drawing))
  settle(g)
  largest=Math.max(largest,JSON.stringify(pack(g)).length)
 }
 // 一般瀏覽器每站約可存 500 萬字元
 assert.ok(largest<4_000_000,String(largest))
 assert.ok(JSON.stringify(pack(g)).length<100_000)
})
test('聖經小學堂：十題不重複、答對得 20 分、答案不外洩、可存檔還原',()=>{
 let g=fresh(2,'school')
 const asked=[]
 while(g.phase!=='end'){
  advance(g)
  if(g.phase==='end')break
  const {kind,key,view}=g.plan[g.index]
  assert.equal(kind,'quiz')
  const source=school.find(q=>q[0]===view.prompt)
  assert.equal(view.options[key.answer],source[1][0])
  asked.push(view.prompt)
  for(const viewer of [0,null]){
   const s=screen(g,viewer)
   assert.equal(s.key,undefined);assert.ok(!JSON.stringify(s).includes(key.ref))
  }
  submit(g,0,g.index,key.answer);submit(g,1,g.index,(key.answer+1)%4)
  g=unpack(JSON.parse(JSON.stringify(pack(g))),g.players)
  settle(g)
  assert.deepEqual(g.rounds.at(-1).gains,[20,0])
 }
 assert.ok(asked.length===10&&unique(asked))
 assert.deepEqual(g.players.map(p=>p.score),[200,0])
 assert.equal(screen(g,0).mode,'school')
})
test('輕旅行仍是兩題問答',()=>{
 assert.equal(fresh(2,'short').plan.filter(r=>r.kind==='quiz').length,2)
})
