import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {test} from 'node:test'
const url=new URL('../prototypes/v2/index.html',import.meta.url).href
const browser=await chromium.launch(process.env.CHANNEL?{channel:process.env.CHANNEL}:{})
const errors=[]
async function open(width,height){
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'})
  page.setDefaultTimeout(4000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  return page
}
try{
  for(const [width,height] of [[320,660],[375,740],[844,390],[1280,720],[1440,900],[1920,1080]]){
    await test(width+' × '+height+'，17 幕無橫向溢出，投影不含手機控制',async()=>{
      const p=await open(width,height)
      if(width===1280||width===1920)await p.selectOption('#view','stage')
      assert(await p.locator('img').first().evaluate(img=>img.naturalWidth>0))
      assert.equal(await p.locator('#scene option').count(),17)
      for(let i=0;i<17;i++){
        await p.selectOption('#scene',String(i))
        assert.equal(await p.locator('#stage :is(input,button,select)').count(),0)
        const ok=await p.evaluate(()=>['#stage','#player','footer','body'].every(s=>{
          const el=document.querySelector(s)
          return !el.clientWidth||(el.scrollWidth<=el.clientWidth+1&&(s!=='#stage'||el.scrollHeight<=el.clientHeight+1))
        }))
        assert(ok,'scene '+i)
        const visible = await p.locator('#stage,#player').allTextContents()
        assert.doesNotMatch(visible.join(' '), /港口|船員|帆船|選港|全港|safe harbor|sailboat|fleet/i)
      }
      await p.close()
      assert.deepEqual(errors,[])
    })
  }
  await test('換語言、兩次揭曉、抽卡、錯答與私人提示',async()=>{
    const p=await open(1440,900)
    const pick=i=>p.click('[data-choice="'+i+'"]')
    const jump=i=>p.selectOption('#scene',String(i))
    const submit=()=>p.click('.cta')
    await p.fill('#nick','Lin')
    await p.selectOption('#gender','f')
    await p.selectOption('#language','English')
    assert.equal(await p.inputValue('#nick'),'Lin')
    assert.equal(await p.inputValue('#gender'),'f')
    await submit()
    await p.click('#next')
    await p.click('#next')
    await pick(1);await submit()
    assert(!(await p.innerText('#stage')).includes('Explorer'))
    await jump(4);await pick(1);await submit();await p.click('#next')
    assert.match(await p.innerText('#player'),/Correct/)
    await jump(9);await pick(2);await submit();await p.click('#next')
    assert.match(await p.innerText('#stage'),/153/)
    await p.click('#next')
    assert.equal(await p.locator('.face').count(),3)
    await pick(0);await p.click('#toggle')
    assert.equal(await p.locator('[aria-pressed=true]').count(),1)
    await submit();await jump(14);await p.click('#use')
    assert.equal(await p.locator('#use').count(),0)
    await jump(9);await pick(0);await submit();await jump(11)
    assert.equal(await p.locator('.face').count(),0)
    await p.close()
    assert.deepEqual(errors,[])
  })
  await test('馬賽克鎖分、畫板及投影分離',async()=>{
    const p=await open(1440,900)
    await p.selectOption('#scene','12')
    await p.click('#freeze')
    assert.match(await p.innerText('#player'),/鎖定分數/)
    assert.equal(await p.locator('#player .option').count(),4)
    await p.selectOption('#scene','13')
    assert(!(await p.innerText('#stage')).includes('鴿子'))
    const box=await p.locator('#player canvas').boundingBox()
    await p.mouse.move(box.x+10,box.y+10);await p.mouse.down()
    await p.mouse.move(box.x+70,box.y+90);await p.mouse.up()
    await p.click('.cta')
    assert.match(await p.innerText('#player'),/已收到/)
    await p.close()
    assert.deepEqual(errors,[])
  })
  await test('全螢幕遭拒時仍能用方向鍵、暫停、退出及播放完整片頭',async()=>{
    const p=await open(1440,900)
    await p.evaluate(()=>{
      document.querySelector('#stage').requestFullscreen=async()=>{throw Error('denied')}
    })
    await p.click('#full')
    await p.waitForSelector('#leave')
    await p.keyboard.press('ArrowRight')
    assert.match(await p.innerText('#stage'),/燈光亮起/)
    await p.keyboard.press('p')
    assert.equal(await p.innerText('#pause'),'繼續')
    await p.keyboard.press('p')
    await p.waitForFunction(()=>document.querySelector('#scene').selectedIndex===2,null,{timeout:18000})
    await p.keyboard.press('ArrowRight')
    assert.match(await p.innerText('#stage'),/CUBE COUNT/)
    await p.keyboard.press('Escape')
    assert(await p.locator('footer').isVisible())
    await p.close()
    assert.deepEqual(errors,[])
  })
}finally{await browser.close()}
