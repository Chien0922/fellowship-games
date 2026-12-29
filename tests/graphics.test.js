import test from 'node:test'
import assert from 'node:assert/strict'
import { cubes } from '../src/graphics.js'

test('減少動態效果時，方塊在遮圖前輪流顯示四個靜止視角', (t) => {
  const original = globalThis.matchMedia
  t.after(() => {
    if (original) globalThis.matchMedia = original
    else delete globalThis.matchMedia
  })
  let reduced = true
  globalThis.matchMedia = (query) => ({ matches: reduced && query === '(prefers-reduced-motion: reduce)' })
  function view(seconds) {
    const points = []
    const context = {
      clearRect() {},
      beginPath() {},
      lineTo(x, y) { points.push([x, y]) },
      closePath() {},
      fill() {},
      stroke() {},
    }
    cubes({ getContext: () => context }, [1, 0, 2, 3], seconds)
    return JSON.stringify(points)
  }
  const views = [0, 3, 6, 9].map(view)
  assert.equal(new Set(views).size, 4)
  assert.equal(view(2.9), views[0])
  assert.equal(view(12), views[0])
  reduced = false
  assert.notEqual(view(0), view(0.5))
})
