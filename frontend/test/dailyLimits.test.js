import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bandFor, dailyLimitShares, kcal } from '../src/dailyLimits.js'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'

const total = (nutrient, value, extra = {}) => ({ nutrient, status: 'value', value, unit: nutrient === 'energy' ? 'kJ' : 'g', conflicted: false, ...extra })
const share = (nutrient, packet, consumed) => dailyLimitShares(packet, consumed).shares.find(item => item.nutrient === nutrient)

test('a packet with exactly the daily limit is 100 percent for every nutrient', () => {
  const packet = [total('energy', '8368'), total('added_sugars', '50'), total('sodium', '2'), total('fat', '67'), total('saturated_fat', '22'), total('trans_fat', '2')]
  for (const item of dailyLimitShares(packet).shares) {
    assert.deepEqual([item.status, item.percent, item.band, item.packets], ['ok', 100, 'over', 1], item.nutrient)
  }
  assert.equal(kcal(8368), 2000)
})

test('bands change exactly at their limits', () => {
  assert.deepEqual([19.9, 20, 49.9, 50, 99.9, 100].map(bandFor), ['small', 'notable', 'notable', 'half', 'half', 'over'])
})

test('packets are rounded down, and nothing is divided by zero', () => {
  assert.equal(share('added_sugars', [total('added_sugars', '18')]).packets, 2.7)
  assert.equal(share('fat', [total('fat', '6')]).packets, 11)
  assert.equal(share('fat', [total('fat', '0')]).packets, null)
  assert.equal(dailyLimitShares([total('fat', '0')]).first, null)
})

test('total sugar is used only when added sugar is missing', () => {
  assert.equal(share('added_sugars', [total('sugars', '40'), total('added_sugars', '10')]).percent, 20)
  const fallback = share('added_sugars', [total('sugars', '25')])
  assert.deepEqual([fallback.percent, fallback.totalSugars], [50, true])
  assert.equal(share('added_sugars', [total('added_sugars', null, { status: 'unknown', conflicted: true }), total('sugars', '25')]).status, 'unclear')
})

test('missing and inexact totals never get a percentage', () => {
  assert.equal(share('salt', []).status, 'missing')
  assert.equal(share('salt', [total('sodium', null, { status: 'unknown' })]).status, 'missing')
  for (const extra of [{ conflicted: true }, { status: 'bounded' }, { unit: 'mg' }]) {
    const item = share('salt', [total('sodium', '1', extra)])
    assert.equal(item.status, 'unclear')
    assert.equal(item.percent, undefined)
  }
})

test('the headline is the nutrient that reaches its limit first', () => {
  const { first } = dailyLimitShares([total('sugars', '10'), total('sodium', '1'), total('fat', '20')])
  assert.deepEqual([first.nutrient, first.percent, first.packets], ['salt', 50, 2])
})

test('an entered amount is compared with the limit', () => {
  const packet = [total('fat', '20')]
  assert.deepEqual([share('fat', packet, [total('fat', '33.5')]).eatenPercent, share('fat', packet, [total('fat', '33.5')]).eatenOver], [50, false])
  assert.equal(share('fat', packet, [total('fat', '67')]).eatenOver, true)
  assert.equal(share('fat', packet).eatenPercent, null)
})

test('panel copy is complete and keeps its placeholders in every language', () => {
  const names = text => (text.match(/{{\w+}}/g) ?? []).sort()
  const english = textAnalysisLocale('en')
  for (const language of ['te', 'hi']) for (const key of Object.keys(english).filter(name => name.startsWith('limit'))) {
    const text = textAnalysisLocale(language)[key]
    assert.ok(text && text !== english[key], `${language} ${key}`)
    assert.deepEqual(names(text), names(english[key]), `${language} ${key}`)
  }
})
