import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' })
try {
  await mkdir('output/rules', { recursive: true })
  for (const width of [1280, 320, 390]) {
    const page = await browser.newPage({ viewport: { width, height: width === 1280 ? 720 : 760 } })
    await page.goto(process.argv[2] || 'http://127.0.0.1:4196/')
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    if (width === 1280) {
      const rows = await page
        .locator('.home .actions button')
        .evaluateAll((buttons) => buttons.map((b) => b.offsetTop))
      assert.equal(new Set(rows).size, 1, 'home actions share one row')
      await page.screenshot({ path: 'output/rules/home.png' })
    }
    if (width === 320) await page.click('#language')
    const poster = page.locator('.poster')
    assert.equal(await poster.locator('h1').textContent({ timeout: 2000 }), '天選之夜')
    assert.equal(await poster.locator('.wordmark').textContent(), '')
    assert(await poster.locator('.art').evaluate(async (img) => {
      await img.decode()
      return img.naturalWidth > 0
    }))
    // The cards drift slowly, so measure where they rest.
    await page.evaluate(() => document.getAnimations().forEach((a) => a.cancel()))
    const title = await poster.locator('h1').boundingBox()
    const art = await poster.locator('.art').boundingBox()
    assert(title.x + title.width <= art.x + 1, 'title and cards sit side by side')
    await page.click('#rules')
    const dialog = page.locator('dialog')
    const n = await dialog.locator('option').count()
    assert.equal(n, 10)
    for (let i = 0; i < n; i++) {
      await dialog.locator('select').selectOption(String(i))
      const dims = await dialog.evaluate((d) => {
        const section = d.querySelector('section')
        return {
          x: d.scrollWidth - d.clientWidth,
          y: section.scrollHeight - section.clientHeight,
          body: document.documentElement.scrollWidth - innerWidth,
        }
      })
      assert(
        dims.x <= 1 && dims.body <= 1 && (width !== 1280 || dims.y <= 1),
        JSON.stringify([width, i, dims]),
      )
      const text = await dialog.innerText()
      assert.doesNotMatch(text, /港口|船員|選港|全港|safe harbor|draft your crew/i)
      assert.doesNotMatch(text, /密約|押分|抽卡|名畫|wager|pact|ability card/i)
      if (i === 0) assert.match(text, width === 320 ? /Golden Appraiser/i : /黃金估價師/)
      if ([1,2,3,4,6,7].includes(i)) assert.match(text, /85%/)
      if (i === 8) assert.match(text, width === 320 ? /correct final guesses/ : /末棒猜對/)
      if (i === 6) assert.match(text, width === 320 ? /Bible riddles/i : /聖經線索猜謎/)
      if (i === 4) assert.match(text, width === 320 ? /Limited seats/i : /席位爭奪/)
      if (i === 4) await page.screenshot({ path: 'output/rules/seats-' + width + '.png' })
    }
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
    assert.deepEqual(errors, [])
    console.log(width, n, 'pages OK')
    await page.close()
  }
} finally {
  await browser.close()
}
