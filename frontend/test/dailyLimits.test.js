import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bandFor, bands, dailyLimitShares, dailyLimits, kcal } from '../src/dailyLimits.js'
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

test('the limits are the FSSAI figures and the bands are 20, 50 and 100 percent', () => {
  const amounts = Object.fromEntries(Object.entries(dailyLimits).map(([name, { amount, unit }]) => [name, `${amount} ${unit}`]))
  assert.deepEqual(amounts, { energy: '8368 kJ', added_sugars: '50 g', salt: '5 g', fat: '67 g', saturated_fat: '22 g', trans_fat: '2 g' })
  assert.deepEqual(bands, { over: 100, half: 50, notable: 20 })
  assert.equal(share('salt', [total('sodium', '0.6')]).packets, 3.3)
})

test('the notes name every limit and send people with a condition to a doctor', () => {
  const english = textAnalysisLocale('en')
  assert.equal(english.limitOtherFood, 'This counts only this food. Everything else you eat that day adds to the same limit.')
  assert.match(english.limitWho, /diabetes, high blood pressure, heart or kidney disease, may need lower limits\. Ask your doctor\.$/)
  for (const language of ['en', 'te', 'hi']) {
    const { limitSource } = textAnalysisLocale(language)
    for (const figure of ['2000 kcal', '67 g', '22 g', '2 g', '50 g', '5 g']) assert.ok(limitSource.includes(figure), `${language} ${figure}`)
  }
})
