import { quiz, school, pictures, icons, supplies, lesson, stages, groups, wishes } from './content.js'
export const shuffle = items => {
  const a=[...items]
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
const number = n => Math.floor(Math.random()*n)
const sum = arr => arr.reduce((a,b)=>a+b,0)
// mode：long 完整旅程、short 輕旅行、school 聖經小學堂
export function route(n, mode='long'){
  const plan=[]
  const [bank,count]={long:[quiz,5],short:[quiz,2],school:[school,10]}[mode]
  let pack
  for(const [kind,title,seconds,help] of mode==='school'?[lesson]:stages){
    const add=(view={},key=null)=>plan.push({kind,title,seconds,help,view,key})
    switch(kind){
      case 'wish': add({options:wishes});break
      case 'count': {
        const houses=Array.from({length:4},()=>number(5)+3)
        add({houses},sum(houses));break
      }
      case 'watch': pack=shuffle(icons).slice(0,9);add({pack});break
      case 'memory': {const pos=number(9);add({target:pack[pos],options:pack.map((_,i)=>String(i+1))},pos);break}
      case 'choice': add({options:['清泉','晨曦','飛魚','白沙','月光'].slice(0,Math.min(5,Math.ceil(n/2)+1))});break
      case 'math': {
        const tickets=shuffle(Array.from({length:12},(_,i)=>i+1)).slice(0,6)
        add({tickets,target:sum(shuffle(tickets).slice(0,3))});break
      }
      case 'budget': {
        const list=shuffle(supplies).slice(0,3).map(([item,cost])=>[item,cost,number(5)+2])
        add({list},sum(list.map(([,cost,qty])=>cost*qty)));break
      }
      case 'paint': add({},Array.from({length:n},()=>shuffle(pictures)[0]));break
      case 'quiz': for(const [prompt,choices,ref] of shuffle(bank).slice(0,count)){
        const options=shuffle(choices)
        add({prompt,options},{answer:options.indexOf(choices[0]),ref})
      } break
      case 'light':add({options:['提燈','添油']});break
      default:add()
    }
  }
  return plan
}
export function validDrawing(d){
  return Array.isArray(d)&&d.length>0&&d.length<=80&&d.every(line=>Array.isArray(line)&&line.length>0&&line.length<=220&&line.every(p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isInteger(x)&&x>=0&&x<=500)))
}
export function start(players,mode='long'){
  if(players.length<2||players.length>40)throw Error('需要 2 至 40 人')
  const teams=players.length>=6?Math.ceil(players.length/5):1
  const order=shuffle(players.map((_,i)=>i))
  order.forEach((p,i)=>Object.assign(players[p],{team:groups[i%teams],score:0}))
  return {players,mode,plan:route(players.length,mode),index:-1,phase:'ready',answers:new Map(),stats:{},rounds:[]}
}
export function advance(g,now=Date.now()){
  if(!['ready','result'].includes(g.phase))return
  const r=g.plan[++g.index]
  if(!r){g.phase='end';return}
  g.answers=new Map()
  g.phase='play'
  g.deadline=now+r.seconds*1000
  if(r.kind==='guess'){
    const paint=g.plan[g.index-1]
    g.guesses=g.players.map((p,i)=>{
      const team=g.players.map((q,j)=>q.team===p.team?j:-1).filter(j=>j>=0)
      const from=team[(team.indexOf(i)+team.length-1)%team.length]
      const target=paint.key[from]
      const options=shuffle([target,...shuffle(pictures.filter(t=>t!==target)).slice(0,3)])
      return {from,options,answer:options.indexOf(target),drawing:g.drawings.get(from)}
    })
  }
}
export function submit(g,i,idx,value,now=Date.now()){
  if(!g||!Number.isInteger(i)||!g.players[i]||idx!==g.index||g.phase!=='play'||now>g.deadline||g.answers.has(i))return false
  const {kind,view}=g.plan[idx]
  let ok=false
  if(kind==='paint')ok=validDrawing(value)
  else if(kind==='math')ok=Array.isArray(value)&&value.length===3&&new Set(value).size===3&&value.every(v=>view.tickets.includes(v))
  else if(kind==='count'||kind==='budget')ok=Number.isInteger(value)&&value>=0&&value<=9999
  else if(kind==='guess')ok=!!g.guesses[i].drawing&&Number.isInteger(value)&&value>=0&&value<4
  else ok=Number.isInteger(value)&&value>=0&&value<view.options?.length
  if(ok)g.answers.set(i,value)
  return ok
}
export function settle(g){
  if(g.phase!=='play')return
  const {kind,view,key}=g.plan[g.index],a=g.answers
  const gains=g.players.map(()=>0)
  let note='本輪已結束'
  if(kind==='wish'){g.wishes=a;note='心願已收好，終點再揭曉。'}
  if(kind==='watch')note='行囊已蓋上，下個畫面開始尋寶。'
  if(kind==='paint'){g.drawings=a;note='已收到 '+a.size+' 幅畫。下一棒請準備猜題。'}
  if(kind==='count')note='一共有 '+key+' 間小屋。'
  if(kind==='memory')note=view.target+' 藏在第 '+(key+1)+' 格。'
  if(kind==='math')note='其中一組答案為 '+triple(view).join(' ＋ ')+' ＝ '+view.target
  if(kind==='budget')note='愛宴總共需要 '+key+' 元。'
  if(kind==='quiz')note=view.options[key.answer]+' ・ '+key.ref
  if(kind==='guess')note='共猜中 '+[...a].filter(([i,v])=>v===g.guesses[i].answer).length+' 幅。每次猜中，雙方各得 20 分。'
  let counts
  if(['light','choice'].includes(kind)){
    counts=view.options.map((_,i)=>[...a.values()].filter(v=>v===i).length)
    note=counts.map((v,i)=>view.options[i]+' '+v+' 人').join('　')
  }
  for(const [i,v] of a){
    switch(kind){
      case 'count':case 'memory':if(v===key){gains[i]=40;g.stats[i]=true}break
      case 'choice': gains[i]=10+(counts[v]===1?20:0)+(counts.every(Boolean)?10:0);break
      case 'math':if(sum(v)===view.target)gains[i]=40;break
      case 'budget':gains[i]=v===key?40:Math.abs(v-key)<=10?20:0;break
      case 'guess':if(v===g.guesses[i].answer){gains[i]+=20;gains[g.guesses[i].from]+=20}break
      case 'quiz':if(v===key.answer)gains[i]=20;break
      case 'light':gains[i]=!counts.every(Boolean)?0:Math.abs(counts[0]-counts[1])<=1?40:20;break
    }
  }
  if(kind==='choice')g.delivery=a
  if(kind==='light'){
    for(const [i,v] of g.wishes){
      const hit=v===0?!!g.stats[i]:g.delivery.has(i)&&a.has(i)
      g.players[i].wish=(v===0?'專心觀察':'彼此服事')+(hit?' ＋20':' 未達成')
      if(hit)gains[i]+=20
    }
    note+='　含心願獎勵'
  }
  gains.forEach((v,i)=>{g.players[i].score+=v})
  g.rounds.push({note,gains})
  g.phase='result'
}
// 把整場轉成可存成 JSON 的資料。畫作只在作畫和猜圖兩關需要，且只存一份以節省空間。
export function pack(g){
  const {players,answers,wishes,delivery,drawings,guesses,...rest}=g
  const list=m=>m&&[...m]
  const data={...rest,answers:list(answers),wishes:list(wishes),delivery:list(delivery)}
  if(g.plan[g.index]?.kind==='guess'){
    data.drawings=list(drawings)
    data.guesses=guesses.map(({drawing,...guess})=>guess)
  }
  return data
}
// 還原整場。離線期間不扣時間，進行中的這一關重新計時。
export function unpack(data,players,now=Date.now()){
  const map=rows=>rows&&new Map(rows)
  const g={...data,players,answers:map(data.answers),wishes:map(data.wishes),delivery:map(data.delivery),drawings:map(data.drawings)}
  const kind=g.plan[g.index]?.kind
  if(kind==='paint'&&g.phase==='result')g.drawings=g.answers
  if(kind==='guess')g.guesses=data.guesses.map(guess=>({...guess,drawing:g.drawings.get(guess.from)}))
  if(g.phase==='play')g.deadline=now+g.plan[g.index].seconds*1000
  return g
}
function triple({tickets:t,target}){
  for(const a of t)for(const b of t)for(const c of t)if(new Set([a,b,c]).size===3&&a+b+c===target)return [a,b,c]
  throw Error('無解的旅費題')
}
// 僅建立該裝置能看到的畫面，房主與其他人都不會收到個人的畫題。
export function screen(g,i){
  const {phase,index,players,plan,answers,rounds}=g
  const r=plan[index]
  const state={phase,index,mode:g.mode,total:plan.length,players:players.map(({name,score,team,wish,online},j)=>({name,score,team,wish:j===i?wish:undefined,online,done:answers.has(j)})),mine:i,received:answers.size}
  if(!r)return state
  Object.assign(state,{kind:r.kind,title:r.title,help:r.help,left:Math.max(0,g.deadline-Date.now())})
  if(phase==='result'){
    Object.assign(state,rounds.at(-1))
    if(r.kind==='guess'&&i!=null)state.answer=g.guesses[i].options[g.guesses[i].answer]
    return state
  }
  Object.assign(state,r.view)
  if(i!=null){
    if(r.kind==='paint')state.prompt=r.key[i]
    if(r.kind==='guess'){
      const {drawing,options,from}=g.guesses[i]
      Object.assign(state,{drawing,options,artist:players[from].name})
    }
  }
  return state
}
