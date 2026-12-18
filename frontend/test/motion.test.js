import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { countAt, countDuration, meterParts, motionAllowed } from '../src/motion.js'

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const gate = css.indexOf('@media (prefers-reduced-motion: no-preference)')

test('motion needs both normal mode and no reduced-motion preference', () => {
  const view = matches => ({ matchMedia: () => ({ matches }) })
  assert.equal(motionAllowed(false, view(false)), true)
  assert.equal(motionAllowed(true, view(false)), false)
  assert.equal(motionAllowed(false, view(true)), false)
  assert.equal(motionAllowed(false, undefined), false)
})

test('the count runs from 0 to the exact value in under 400 ms', () => {
  assert.ok(countDuration < 400)
  assert.equal(countAt(17, -5), 0)
  assert.equal(countAt(17, 0), 0)
  assert.equal(countAt(17, countDuration), 17)
  assert.equal(countAt(17, 9999), 17)
})

test('all CSS motion sits behind the reduced-motion and assisted-mode check', () => {
  assert.ok(gate > 0)
  assert.doesNotMatch(css.slice(0, gate), /\b(?:animation|transition)(?:-[a-z]+)?\s*:/)
  assert.match(css.slice(gate), /^@media [^{]+{\s*:root:not\(\.assisted\) {/)
})

test('keyframes change only transform and opacity', () => {
  const frames = css.match(/@keyframes [^{]+{(?:[^{}]*{[^{}]*})+\s*}/g)
  assert.ok(frames.length >= 6)
  for (const frame of frames) {
    for (const [, property] of frame.matchAll(/([a-z-]+)\s*:/g)) assert.ok(['transform', 'opacity'].includes(property), frame)
  }
})

test('meters fill one, two or three parts and stay hidden when there is no level', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null } })
  try {
    const { default: ChooseWisely } = await vite.ssrLoadModule('/src/ChooseWisely.jsx')
    const row = (nutrient, value) => ({ nutrient, basis: 'per_100_g',
      amount: { status: 'number', normalized_value: value, normalized_unit: 'g' } })
    const html = renderToStaticMarkup(createElement(ChooseWisely, {
      t: key => key, packet: [], printed: [row('sugars', '40'), row('fat', '10'), row('saturated_fat', '1')],
    }))
    const parts = level => html.match(new RegExp(`<div class="wise-${level}">.*?</div>`))[0].split('class="filled"').length - 1
    for (const level of ['low', 'medium', 'high']) assert.equal(parts(level), meterParts[level])
    assert.doesNotMatch(html.match(/<div class="wise-missing">.*?<\/div>/)[0], /meter/)
  } finally {
    await vite.close()
  }
})
