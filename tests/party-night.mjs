// Exercise the shipped bundle with the existing local relay, without opening a public room.
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { localRoom } from './local-room.mjs'
import { appendFile, mkdir, writeFile, readFile } from 'node:fs/promises'
import { simulateSignaling } from './signaling.mjs'
import { timeline } from '../src/conductor.js'
import { announcement, greetings } from '../src/commentary.js'
import { examples } from '../src/examples.js'
import clips from '../src/audio/zh.json' with { type: 'json' }
import { sizes } from '../src/draft.js'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:4248/'
const n = Number(process.argv[2] || 8)
const teams = n===22 ? 5 : sizes(n)[0]
const wall = n===22 || process.argv.includes('--wall')
const real = !wall && process.argv.includes('--real')
const worker = process.argv.includes('--worker')
if (worker || wall) assert.equal(new URL(base).hostname,'127.0.0.1')
const dir = 'output/playwright/' + (process.env.WEBKIT ? 'webkit-' : '') + n + (wall ? '-wall' : real ? '-real' : '')
await mkdir(dir, { recursive: true })
const browser = process.env.WEBKIT
  ? await webkit.launch({ executablePath:process.env.WEBKIT })
  : await chromium.launch({ args: ['--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding'] })
const closeLocal = wall && !worker ? await localRoom() : null
const problems = []
const began=Date.now()
const journal=dir+'/timing.jsonl'
if(wall) await writeFile(journal,'')
async function open(url, mobile) {
  const page = await browser.newPage({ viewport: mobile ? {width:375,height:740} : {width:1366,height:768} })
  page.setDefaultTimeout(13000)
  page.on('pageerror', e => { problems.push(e.message); console.error(e.stack.slice(0,460)) })
  page.on('console', msg => { if (msg.text().startsWith('Host audio:')) problems.push(msg.text()) })
  if (!worker && !wall) await simulateSignaling(page)
  if (!mobile) {
    await page.addInitScript(() => {
      window.heard = []
      window.playback = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.heard.push([this.buffer.duration, ...args])
        const s=document.querySelector('#stage')?.dataset
        window.playback.push({ms:Date.now(),seq:s?.seq,phase:s?.phase,example:s?.example,brief:s?.brief,
          length:this.buffer.duration,offset:args[1],duration:args[2],running:this.context.state==='running'})
        return start.apply(this,args)
      }
    })
  }
  if (!real && !mobile && !wall) {
    // Keep the transport on wall time when advancing the game's monotonic clock.
    await page.addInitScript(() => {
      const wall = Date.now.bind(Date)
      Object.defineProperty(window, 'realClock', { value: wall })
    })
    await page.clock.install()
    await page.addInitScript(() => { Date.now = window.realClock })
  }
  page.on('requestfailed',r=>{
    if (r.resourceType()==='script' || r.resourceType()==='document')
      console.error('page asset',r.resourceType(),r.failure().errorText)
  })
  const response=await page.goto(url)
  assert.equal(response.status(),200)
  if (mobile) {
    assert.equal(new URL(url).origin,new URL(base).origin)
    assert.ok(await page.locator('form [name=nick]').count(),'missing join form: '+await page.evaluate(()=>
      [...document.querySelectorAll('button')].map(b=>b.id).join(',')))
  }
  return page
}
const snap = (p, name) => p.screenshot({path:dir + '/' + name + '.png', fullPage:true})
const rest = ms => new Promise(r => setTimeout(r,ms))
const phones = []
try {
  const host = await open(base,false)
  await host.click('#host')
  await host.waitForSelector('code')
  const href = await host.locator('.join a').getAttribute('href')
  const batch = wall ? 1 : 5
  for (let i = 0; i < n; i += batch) {
    const group = await Promise.all(Array.from({length:Math.min(n-i,batch)},async (_,j) => {
      const p = await open(href,true)
      if (!i && !j) {
        await p.waitForSelector('#selfie[capture=user]',{state:'attached'})
        await p.setInputFiles('#album','src/art/s37.jpg')
        await p.click('.crop .cta')
        await p.waitForSelector('#face[style*="--photo"]')
        await snap(p, 'join')
      }
      if ((i+j)%2) await p.click('#language')
      await p.fill('[name=nick]', '座位' + (i+j+1))
      await p.selectOption('[name=gender]',(i+j)%2 ? 'm' : 'f')
      await p.click('form .cta')
      await p.waitForSelector('#lobby')
      return p
    }))
    phones.push(...group)
    if (wall) console.log("joined",phones.length)
  }
  await host.waitForFunction(n=>document.querySelector('.join')?.innerText.includes(n+' 人已加入'),n)
  await host.waitForSelector('.named[style*="--photo"]')
  await snap(host,'lobby')
  assert.equal(await host.evaluate(()=>JSON.stringify(sessionStorage).includes('data:image/jpeg')),false)
  if (wall) {
    await host.waitForFunction(()=>document.querySelector('#preload')?.textContent.includes('已就緒'),null,{timeout:90000})
    console.log('wall start',new Date().toISOString(),await host.innerText('#mediaStatus'))
  }
  await host.click('#start')
  console.log('seats',n)
  await host.click('#options')
  await host.waitForFunction(() => document.querySelector('#elapsed')?.textContent.includes('含講解與回放'))
  const estimate = await host.innerText('#elapsed')
  console.log('host',estimate)
  const minutes = Number(estimate.match(/餘約 (\d+) 分/)[1])
  // The trial room has no draft, and a shorter two-person relay.
  assert.ok(minutes >= (n < 8 ? 49 : 60) && minutes <= 90)
  if (n===22) assert.ok(minutes>=68 && minutes<=75)
  await snap(host,'duration')
  await host.click('#options')
  if (real) {
    await host.waitForSelector('#stage[data-kind=order] .ord-demo')
    await host.waitForSelector('#stage[data-kind=intro][data-phase=play]',{timeout:180000})
    await rest(1400)
    await snap(host,'opening')
    await host.waitForSelector('#stage[data-kind=cube][data-explain=true]',{timeout:30000})
    await host.click('#holdAuto')
    await rest(500)
    const paused = await host.innerText('#autoLeft')
    assert.match(paused,/暫停/)
    await host.click('#holdAuto')
    await host.waitForSelector('#stage[data-kind=cube][data-brief=false]',{timeout:45000})
    await phones[0].fill('#value','12')
    await phones[0].click('#submit')
    await snap(host,'cube')
    await host.waitForSelector('#stage[data-kind=cube][data-phase=result]',{timeout:31000})
    await rest(4000)
    await snap(host,'split')
    assert.equal(await host.locator('#layers li').count(),2)
    await host.waitForSelector('#stage[data-kind=cube][data-brief=true]',{timeout:13000})
    const clips=await host.evaluate(()=>window.heard)
    console.log('real clips',clips.length)
    assert.ok(clips.filter(([duration])=>duration>25).length>=5)
    assert.ok(clips.filter(([duration])=>duration<25).length>=3)
    assert.deepEqual(problems,[])
  } else {
    await fullGame(host)
  }
} finally { closeLocal?.(); await browser.close() }

async function fullGame(host) {
  const seen = new Set(), steps = [], practice = []
  let sent = 0, rises = 0, savedDrawing = false
  let missed, stayed, restored=false
  const appearances = new Map()
  const stage = () => host.evaluate(()=>({...document.querySelector('#stage').dataset}))
  for (let i=0;i<460;i++) {
    const h=await stage()
    const tag = h.kind + '-' + (h.explain==='true' ? 'explain' : h.brief==='true' ? 'read' : h.phase)
    if (problems.length) throw Error(problems[0])
    if (i % 10 === 0 || !seen.has(tag)) console.log(i,tag,h.seq,h.page)
    if (wall) {
      const ms=Date.now()-began
      console.log(new Date().toISOString(),tag,h.seq,h.page,ms)
      const r=await host.evaluate(()=>{
        const g=JSON.parse(sessionStorage.getItem('chosen-night-host-v1')).game
        return g.r ?? g.plan[g.pos]
      })
      const s={kind:h.kind, seq:+h.seq, phase:h.phase, brief:h.brief==='true',
        explain:h.explain==='true', example:+h.example, scoringVersion:12, options:r.options,teams:Array(teams)}
      const expected=timeline(s,r,+h.page,1)?.voice.map(v=>v.clip) ?? []
      if (tag==='order-play') expected.push(clips[announcement(r,'play')])
      if (tag==='bible-play') expected.push(...r.clues.map(c=>clips[c[0]]))
      if (h.phase==='play' && h.scene && !s.brief) expected.push(clips[greetings[h.scene]])
      await appendFile(journal,JSON.stringify({ms,tag,seq:h.seq,page:h.page,example:h.example,expected})+'\n')
      if (h.phase==='result' || h.scene || +h.example || (h.phase==='play' && !s.brief && h.kind!=='draft')) {
        await rest(320)
        await snap(host,h.seq+'-'+tag+'-'+h.page+'-'+h.example)
      }
    }
    steps.push([tag,h.seq,h.page])
    if (+h.example) {
      const step = +h.example
      const name = 'practice-' + h.kind + '-' + step
      const selector = '.walkthrough[data-demo-kind="' + h.kind + '"][data-step="' + step + '"]'
      await Promise.all(phones.map(p => p.waitForSelector(selector)))
      const [,offset] = clips[examples[h.kind][step-1][0]]
      await host.waitForFunction(offset => window.heard.some(([duration,at,value]) =>
        duration > 25 && Math.abs(value-offset)<.001),offset,{timeout:4000})
      const sample = host.locator(selector)
      await phones[0].locator(selector).click()
      assert.equal(await phones[0].locator('canvas').evaluateAll(nodes => nodes.some(node => node.onpointerdown !== null)), false)
      assert.equal(await sample.getAttribute('data-answer'),String(step === examples[h.kind].length))
      assert.equal(await sample.evaluate(el => el.closest('.board').scrollHeight <= el.closest('.board').clientHeight + 1),true,name)
      if (h.kind === 'side') assert.equal(await sample.locator('[data-choice]').count(),2)
      assert.ok((await Promise.all(phones.map(p => p.locator('#submit').count()))).every(count => !count))
      practice.push(name)
      console.log(name,'OK')
      if(n<=8) {
        await rest(600)
        await Promise.all([snap(host,name),snap(phones[0],name+'-phone')])
      }
    }
    if (!seen.has(tag)) {
      seen.add(tag)
      if (n<=8 && h.phase!=='sealed') {
        await rest(h.phase==='result' ? 1280 : 550)
        await snap(host,tag)
      }
    }
    if (h.kind==='rank' && (await host.inputValue('#size'))!==String(teams))
      await host.selectOption('#size',String(teams))
    if (h.kind==='cube' && h.phase==='result' && n===22) {
      const expected=await host.evaluate(()=>{
        const g=JSON.parse(sessionStorage.getItem('chosen-night-host-v1')).game
        return {layers:Math.max(...g.plan[g.pos].heights), total:g.plan[g.pos].key}
      })
      assert.equal(await host.locator('#next').isDisabled(),true)
      assert.ok((await host.innerText('#total-cubes')).includes(String(expected.total)))
      await host.waitForFunction(n=>document.querySelectorAll('#layers li').length===n,expected.layers)
      await rest(70)
      assert.equal(await host.locator('#layers li').count(),expected.layers)
      assert.ok((await host.innerText('#total-cubes')).endsWith('= '+expected.total))
      assert.equal(await host.locator('#next').isDisabled(),true)
      console.log('cube breakdown',expected.layers,expected.total,'OK')
      await snap(host,'breakdown-'+h.seq)
      if (!restored) {
        const phone=phones.at(-1)
        await phone.reload()
        await phone.waitForSelector('[name=nick]')
        await rest(450)
        await phone.click('form .cta')
        await phone.waitForSelector('form[data-kind=cube]')
        restored=true
        console.log('same-tab rejoin OK')
      }
    }
    if (h.kind==='cube' && h.phase==='result' && n<=8 && !wall && h.seq==='11') {
      await host.clock.fastForward(5700)
      await rest(440)
      await snap(host,'five-layers')
    }
    if (['board','rank','end'].includes(h.kind)) {
      const rising=await host.locator('.climbing').count()
      rises+=rising
      if (rising && n<=8 && h.kind==='board') {
        await rest(1900)
        await snap(host,'rising')
      }
    }
    if (h.phase==='end') break
    assert.ok(!['offer','stake','pact','reveal','mission'].includes(h.kind))
    if (h.phase==='play' && !h.scene && h.brief==='false') {
      await Promise.all(phones.map(p=>p.waitForSelector('form[data-seq="'+h.seq+'"][data-brief=false]')))
      if (h.kind==='bible') {
        for (const length of [1,2,3]) {
          if (!wall && length!==1) await host.clock.fastForward(7050)
          await Promise.all(phones.map(p=>p.waitForSelector('.shared-phone p:nth-child('+length+')')))
          assert.equal(await host.locator('.shared p').count(),length)
        }
        if (n<=8) await snap(host,'clues')
      }
      if (h.kind==='paint') {
        // Only artists see the previous image. Let the six real seconds run
        // on their phones so the heartbeat and the drawing gesture share a clock.
        await Promise.all(phones.map(p=>p.waitForFunction(
          ()=>!document.querySelector('canvas') || !!document.querySelector('#undo'))))
      }
      const artists=await Promise.all(phones.map(p=>p.locator('#submit').count()))
      const active=phones.filter((_,j)=>artists[j])
      const expected = h.kind==='draft' ? 1 : ['art','bible','paint','guess'].includes(h.kind) ? teams : n
      assert.equal(active.length,expected,tag+' active')
      if (n<=8 && ['paint','guess','bible'].includes(h.kind)) await snap(active[0],'mobile-'+h.kind)
      if (h.kind==='paint') await active[0].evaluate(()=>{
        const tools=document.querySelector('#wipe').getBoundingClientRect()
        if (tools.bottom>document.querySelector('#submit').getBoundingClientRect().top) throw Error('overlap')
      })
      if (!savedDrawing && h.kind==='paint' && n<=8) {
        const artist = active[0]
        const canvas = await artist.locator('canvas').boundingBox()
        await artist.click('[data-ink="4"]')
        await artist.mouse.move(canvas.x+24,canvas.y+28)
        await artist.mouse.down()
        await artist.mouse.move(canvas.x+55,canvas.y+52,{steps:5})
        await artist.mouse.up()
        await artist.click('#undo')
        assert.equal(await artist.locator('#submit').isDisabled(),true)
      }
      if (wall && (h.kind==='paint' || h.kind==='guess')) {
        for (const p of active) appearances.set(p,(appearances.get(p)??0)+1)
      }
      if (wall && h.kind==='side' && !missed) {
        missed=+h.seq
        active.pop()
      }
      if (wall && h.kind==='port' && !stayed) {
        stayed=+h.seq
        active.pop()
      }
      const data = await host.evaluate(()=>{
        const {game:g,players}=JSON.parse(sessionStorage.getItem('chosen-night-host-v1'))
        return { key:g.plan[g.pos].key, guesses:(g.r ?? g.plan[g.pos]).kind==='guess' ?
          players.map(p=>g.teams[p.team].word[0]) : [] }
      })
      await Promise.all(active.map(async (p,index)=>{
        if (wall) {
          const delay = h.kind==='paint' ? 4200+index*4100 : h.kind==='guess' ? 1800+index*1700 :
            h.kind==='draft' ? 2300 : 400+((index*7+Number(h.seq))%22)*430
          await rest(delay)
        }
        const v=await p.evaluate(({index,key,seq,guess,leaveToTimer})=>{
          const $=s=>document.querySelector(s)
          if ($('form').dataset.seq!==seq) return false
          if ($('#undo')) {
            const c=$('canvas'), b=c.getBoundingClientRect()
            if (document.querySelectorAll('[data-ink]').length!==10) throw Error('no palette')
            for(const ink of [2,6]) {
              $('[data-ink="'+ink+'"]').click()
              $('[data-width="18"]').click()
              for(const [type,x] of [['pointerdown',30],['pointermove',95],['lostpointercapture',100]])
                c.dispatchEvent(new PointerEvent(type,{pointerId:1,isPrimary:true,clientX:b.left+x,clientY:b.top+ink*15}))
            }
          } else if ($('.ord-option')) {
            for(const i of key) $('.ord-option[data-card="' + i + '"]').click()
          } else if ($('#value') || $('#guessText')) {
            const input=$('#value') || $('#guessText')
            if ($('#guessText') && $('[data-i]')) throw Error('guess is a choice')
            input.value=$('#value') ? String(index%3===0?key:12) : guess
            input.dispatchEvent(new Event('input'))
          } else {
            const opts=Array.from(document.querySelectorAll('[data-i]:not(:disabled)'))
            if(!opts.length) throw Error('missing options')
            opts[index%opts.length].click()
          }
          if ($('#submit').disabled) throw Error('disabled submit')
          if (!leaveToTimer) $('#submit').click()
          return true
        },{index,key:data.key,seq:h.seq,guess:index%2===0 && data.guesses.length ? data.guesses[phones.indexOf(p)] : '珍奶',leaveToTimer:n<=8 && !savedDrawing && h.kind==='paint' && index===0})
        assert.equal(v,true)
      }))
      if (n<=8 && !savedDrawing && h.kind==='paint') {
        const remaining = await active[0].locator('#player time').innerText()
        // Work on a real phone countdown for the auto-save gesture, to exercise heartbeats.
        assert.ok(Number(remaining)>0)
        await active[0].waitForSelector('#submit',{state:'detached',timeout:250000})
        savedDrawing = true
      }
      if(wall) await appendFile(journal,JSON.stringify({ms:Date.now()-began,seq:h.seq,kind:h.kind,
        submitted:active.map(p=>phones.indexOf(p)+1)})+'\n')
      sent+=active.length
      if (h.kind==='draft') {
        await host.waitForFunction(seq=>document.querySelector('#stage').dataset.seq!==seq,h.seq)
        continue
      }
      await host.waitForFunction(expected=>{
        const game=JSON.parse(sessionStorage.getItem('chosen-night-host-v1')).game
        return game.answers.entriesOfMap.length===expected
      },active.length)
    }
    if(n===22 && ['paint','guess'].includes(h.kind) && h.phase==='play' && h.brief==='false') {
      await host.waitForFunction(()=>document.querySelector('.strip span')?.innerText.includes('全隊已交齊'))
      assert.ok(Number(await host.innerText('#stage time'))<=3)
      console.log('3s handoff', h.kind, h.seq)
    }
    if(wall) {
      await host.waitForFunction(previous=>{
        const now=document.querySelector('#stage')?.dataset
        return now && ['seq','phase','page','brief','explain','example'].some(k=>now[k]!==previous[k])
      },h,{timeout:110000})
      continue
    }
    // Capturing screenshots may take longer than a read-in on a loaded Mac.
    // Never apply the next clock jump to an already-open question.
    const latest = await stage()
    if (['seq','phase','page','brief','explain','example'].some(k=>latest[k]!==h[k])) continue
    const jump = h.kind==='teams' ? 80000 : h.phase==='play' && h.brief==='false' ? 250000 : 35000
    await host.clock.fastForward(jump)
    await rest(100)
    const after = await stage()
    if (after.seq===h.seq && after.phase===h.phase && after.page===h.page && after.brief===h.brief && after.explain===h.explain && after.example===h.example) {
      await rest(200)
      await host.clock.fastForward(700)
      if ((await stage()).seq===h.seq && (await stage()).phase===h.phase && (await stage()).page===h.page &&
        (await stage()).brief===h.brief && (await stage()).explain===h.explain && (await stage()).example===h.example) {
        console.log((await host.locator('footer').innerText()).slice(0,250))
        throw Error('stalled '+tag)
      }
    }
  }
  if(wall) {
    console.log('wall end',new Date().toISOString(),Date.now()-began)
    await writeFile(dir+'/playback.json',JSON.stringify(await host.evaluate(()=>window.playback)))
  }
  const final=await Promise.all(phones.map(async p=>{
    await p.waitForSelector('#keep')
    return p.evaluate(()=>Array.from(document.querySelectorAll('.ranks b'),x=>x.textContent))
  }))
  assert.deepEqual(practice,Object.entries(examples).flatMap(([kind,steps]) =>
    steps.map((_,i) => 'practice-' + kind + '-' + (i+1))))
  const relays = 6
  for (const [name,expected] of Object.entries({order:6,cube:6,side:10,first:3,port:3,bible:8,art:10,paint:(Math.min(n,4)-1)*relays,guess:relays})) {
    assert.equal(steps.filter(([tag])=>tag===name+'-play').length, expected, name)
  }

  assert.equal(sent+Number(!!missed)+Number(!!stayed),28*n + (teams>1 ? n-teams : 0) + (18+Math.min(n,4)*relays)*teams)
  const scores=await host.evaluate(()=>JSON.parse(sessionStorage.getItem('chosen-night-host-v1')).players
    .map(p=>p.score).sort((a,b)=>b-a).map(String))
  assert.deepEqual(final[0],scores)
  if (n>=8) assert.ok(rises>0)
  for(const ranking of final) {
    assert.equal(ranking.length,n)
    assert.deepEqual(ranking,final[0])
  }
  for(const name of ['intro-play','cube-result','board-result','port-result','teams-result','bible-play','art-result','guess-result','scene-play','end-end'])
    assert.ok(seen.has(name),name)
  assert.deepEqual(problems,[])
  await snap(phones[0],'scorecard')
  const heard = await host.evaluate(()=>window.heard)
  await writeFile(dir+'/results.json',JSON.stringify({seats:n,steps,practice,sent,rises,savedDrawing,worker,heard,problems},null,2))
  await host.click('#options')
  const request=host.waitForEvent('download')
  await host.click('#exportRecap')
  const download=await request
  await download.saveAs(dir+'/report.json')
  const raw=await readFile(dir+'/report.json','utf8')
  assert.doesNotMatch(raw,/座位|token|nickname|photo|data:image|entriesOfMap|room|secret|answers|prompt|drawing|credentials/i)
  const report=JSON.parse(raw)
  assert.equal(report.scores.length,n)
  assert.equal(report.rounds.length,43)
  assert.equal(report.teamScores.length,teams)
  assert.deepEqual(report.scores.map(p=>p.total).sort((a,b)=>b-a).map(String),scores)
  for(const player of report.scores){
    const total=report.rounds.reduce((sum,r)=>sum+r.points[['guess','art','bible'].includes(r.kind)?player.team:player.player],0)
    assert.equal(Math.round(total*100)/100,player.total)
  }
  for(const r of report.rounds) {
    assert.equal(r.received,r.expected-Number([missed,stayed].includes(r.seq)),JSON.stringify(r))
    if (r.seq===stayed) assert.equal(r.effective,n)
  }
  if(n===22) {
    assert.ok(restored && missed && stayed)
    for (const event of ['offline','returned']) assert.ok(report.events.some(e=>e.event===event))
    const counts=await host.evaluate(()=>JSON.parse(sessionStorage.getItem('chosen-night-host-v1')).game.teams
      .map(t=>t.ids.map(id=>t.appearances[id])))
    assert.deepEqual(counts.map(c=>c.length).sort(),[4,4,4,5,5])
    for (const c of counts) {
      assert.equal(c.reduce((a,b)=>a+b),24)
      assert.ok(Math.max(...c)-Math.min(...c)<=1)
    }
    assert.equal(appearances.size,n)
    assert.deepEqual([...appearances.values()].sort(),counts.flat().sort())
    console.log('appearances',JSON.stringify(counts))
  }
  assert.equal(report.media.at(-1).images,'10/10')
  assert.equal(report.media.at(-1).failures,0)
  assert.equal(report.media.at(-1).audio.split('/')[0],report.media.at(-1).audio.split('/')[1])
  console.log('anonymous recap: 43 scored rounds, totals verified for',n,'players and',teams,'teams')
  await host.click('#finish')
  await host.click('#askYes')
  await host.waitForSelector('#host')
  console.log('OK seats',n,'steps',steps.length,'sent',sent,'audio',heard.length,'rises',rises,'closed')
}
