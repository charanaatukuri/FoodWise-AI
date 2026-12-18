import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import {
  createTextAnalysisSession, maxLabelLength, prepareTextRequest, safeEvidenceUrl,
  textAnalysisError,
} from '../src/textAnalysis.js'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'

const sections = Object.fromEntries(
  ['ingredients', 'allergens', 'nutrition', 'whole_packet'].map(key => [key, { status: 'partial', data: {} }]),
)
const result = {
  schema_version: 1, status: 'partial', source: 'manual', consumption: null,
  ...sections, original_text: 'सामग्री: सिट्रिक अम्ल', normalized_text: 'सामग्री: सिट्रिक अम्ल',
}
const response = (data = result) => ({ ok: true, json: async () => ({ data }) })

test('renders ambiguous alternatives and contradictory package evidence in all three languages', async () => {
  const vite = await createServer({
    server: { middlewareMode: true, ws: false, watch: null },
  })
  try {
    const { default: TextAnalysisResult } = await vite.ssrLoadModule('/src/TextAnalysisResult.jsx')
    for (const [locale, original] of [
      ['en', 'May contain milk or soy'],
      ['te', 'పాలు లేదా సోయా ఉండవచ్చు'],
      ['hi', 'दूध या सोया हो सकता है'],
    ]) {
      const messages = textAnalysisLocale(locale)
      const t = (key, options) => messages[key] ?? options?.defaultValue ?? key
      const html = renderToStaticMarkup(createElement(TextAnalysisResult, {
        t, result: {
          ...result,
          allergens: { status: 'ambiguous', data: { statements: [{
            kind: 'precautionary', original_text: original, allergens: [],
            alternative_groups: [{ allergens: ['milk', 'soy'], unresolved_terms: [] }],
          }] } },
          nutrition: { status: 'ambiguous', data: { package_measures: [{
            name: 'net_quantity', original_name: 'Net weight', expected_dimension: 'mass',
            amount: { status: 'number', dimension: 'volume', original_text: '200 mL',
              original_value: '200', original_unit: 'mL' },
          }] } },
        },
      }))
      for (const copy of ['precautionary', 'ambiguous_allergen_alternatives', 'contradictory_package_unit']) {
        assert.ok(messages[copy])
        assert.ok(html.includes(t(copy)))
      }
      assert.ok(html.includes(original))
      assert.ok(html.includes('Net weight 200 mL'))
      assert.match(html, new RegExp(`<li>${t('milk')}</li><li>${t('soy')}</li>`))
    }
  } finally {
    await vite.close()
  }
})

test('renders explanations, possible allergens and date checks in all three languages', async () => {
  const vite = await createServer({
    server: { middlewareMode: true, ws: false, watch: null },
  })
  try {
    const { default: TextAnalysisResult } = await vite.ssrLoadModule('/src/TextAnalysisResult.jsx')
    for (const locale of ['en', 'te', 'hi']) {
      const messages = textAnalysisLocale(locale)
      const t = (key, options) => messages[key] ?? options?.defaultValue ?? key
      const html = renderToStaticMarkup(createElement(TextAnalysisResult, {
        t, result: {
          ...result,
          ingredients: { status: 'partial', data: { ingredients: [{
            status: 'confirmed', ingredient: { name: 'Sugar', original_text: 'Sugar' }, candidates: [], children: [],
            health: { exposure_note: 'Exposure note', findings: [{
              topic: 'purpose', explanation: 'Explanation text', limitations: 'Limit text', sources: [],
            }] },
          }] } },
          allergens: { status: 'partial', data: { statements: [], ingredient_evidence: [{
            kind: 'ingredient_derived', original_text: 'Milk powder', candidates: [{ allergen: 'milk' }],
          }] } },
          nutrition: { status: 'partial', data: { printed_dates: [{
            kind: 'best_before', status: 'read', date: '2027-04-09', precision: 'day', order_assumed: true,
            original_text: 'Best Before: 09/04/2027',
          }] } },
          whole_packet: { status: 'partial', data: { nutrients: [
            { nutrient: 'energy', status: 'value', value: '3012.480', unit: 'kJ' },
          ] } },
        },
      }))
      for (const key of ['healthNotice', 'topic_purpose', 'possibleAllergens', 'dates', 'dateOrder', 'dateConfirm']) {
        assert.ok(html.includes(t(key)), `${locale} ${key}`)
      }
      for (const text of ['Explanation text', 'Limit text', 'Exposure note', '9 April 2027', 'Milk powder', 'value="2027-04-09"', `720 ${t('kcal')}`]) {
        assert.ok(html.includes(text), `${locale} ${text}`)
      }
      assert.ok(!html.includes(t('bestIn').replace('{days}', '')), 'No countdown before confirmation')
    }
  } finally {
    await vite.close()
  }
})

test('explains a missing ingredient list and an unstated nutrition amount in all three languages', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null } })
  try {
    const { default: TextAnalysisResult } = await vite.ssrLoadModule('/src/TextAnalysisResult.jsx')
    for (const locale of ['en', 'te', 'hi']) {
      const messages = textAnalysisLocale(locale)
      const t = (key, options) => messages[key] ?? options?.defaultValue ?? key
      const html = renderToStaticMarkup(createElement(TextAnalysisResult, { t, result: {
        ...result,
        ingredients: { status: 'unavailable', data: { ingredients: [], warnings: [{ code: 'no_ingredient_list' }] } },
        nutrition: { status: 'partial', data: { values: [{
          nutrient: 'energy', kind: 'nutrient', basis: 'unknown',
          amount: { status: 'number', original_value: '59', original_unit: 'kcal' },
        }] } },
      } }))
      for (const key of ['no_ingredient_list', 'checkBasis', 'unknownBasisColumn']) {
        assert.ok(messages[key] && html.includes(messages[key]), `${locale} ${key}`)
      }
      assert.ok(html.includes('59 kcal'))
      for (const key of ['noIngredients', 'noNutrition', 'per_100_g']) assert.ok(!html.includes(`>${messages[key]}<`), `${locale} ${key}`)
    }
  } finally {
    await vite.close()
  }
})

test('prepares only manual text and optional decimal-string consumption', () => {
  assert.deepEqual(JSON.parse(prepareTextRequest('సిట్రిక్ ఆమ్లం', '', 'servings').body), { text: 'సిట్రిక్ ఆమ్లం' })
  for (const amount of ['०.५०००००', '౦.౫౦౦౦౦౦', '0.500000']) {
    assert.deepEqual(JSON.parse(prepareTextRequest('Label', amount, 'packets').body), {
      text: 'Label', consumption: { amount: '0.500000', unit: 'packets' },
    })
  }
  assert.equal(JSON.parse(prepareTextRequest('Label', '0', 'g').body).consumption.amount, '0')
})

test('counts Unicode code points and keeps escaped JSON within the wire budget', () => {
  assert.equal(prepareTextRequest('\u0085 ', '', 'g').error, 'emptyText')
  assert.ok(prepareTextRequest('𑀓'.repeat(maxLabelLength), '', 'g').body)
  assert.equal(prepareTextRequest('𑀓'.repeat(maxLabelLength + 1), '', 'g').error, 'longText')
  const escaped = prepareTextRequest('a' + '\u0000'.repeat(maxLabelLength - 1), '', 'g').body
  assert.ok(new TextEncoder().encode(escaped).length < 128 * 1024)
})

test('rejects imprecise or invalid amounts and enforces exact quantity bounds', () => {
  for (const value of ['1e2', '-1', '+1', 'NaN', '01', '1.1234567', '10000.000001', '10001']) {
    assert.equal(prepareTextRequest('Label', value, 'servings').field, 'amount')
  }
  assert.equal(prepareTextRequest('Label', '1', 'kg').error, 'badQuantity')
  assert.equal(prepareTextRequest('Label', '1000000.000001', 'mL').error, 'badQuantity')
  assert.ok(prepareTextRequest('Label', '10000.000000', 'packets').body)
  assert.ok(prepareTextRequest('Label', '1000000', 'g').body)
})

test('maps structured errors and only allows credential-free HTTPS references', () => {
  assert.equal(textAnalysisError(422, 'ANALYSIS_RESULT_TOO_LARGE'), 'largeResult')
  assert.equal(textAnalysisError(422, 'INVALID_INPUT'), 'invalidRequest')
  assert.equal(textAnalysisError(503), 'unavailable')
  assert.equal(textAnalysisError(504), 'timeout')
  assert.equal(textAnalysisError(429), 'busy')
  assert.equal(safeEvidenceUrl('https://example.org/ref'), 'https://example.org/ref')
  for (const url of ['javascript:alert(1)', 'data:text/plain,ref', 'http://example.org', 'https://user@example.org']) {
    assert.equal(safeEvidenceUrl(url), null)
  }
})

test('submits only through the Spring proxy and preserves the response', async () => {
  const body = prepareTextRequest(result.original_text, '', 'g').body
  const session = createTextAnalysisSession(async (endpoint, options) => {
    assert.equal(endpoint, '/api/food/text-analysis')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers['Accept-Language'], 'hi')
    assert.equal(options.cache, 'no-store')
    assert.equal(options.body, body)
    return response()
  })
  assert.deepEqual(await session.submit(body, 'hi'), { type: 'result', data: result })
  assert.equal(session.busy, false)
})

test('duplicate, cancelled and stale responses do not replace a new result', async () => {
  const pending = []
  const session = createTextAnalysisSession((_, options) =>
    new Promise(resolve => pending.push({ resolve, signal: options.signal })),
  )
  const old = session.submit('{}', 'en')
  assert.equal(session.busy, true)
  assert.equal(await session.submit('{}', 'en'), null)
  session.cancel()
  assert.equal(pending[0].signal.aborted, true)
  const fresh = session.submit('{}', 'te')
  pending[0].resolve(response())
  assert.equal(await old, null)
  assert.equal(session.busy, true)
  pending[1].resolve(response())
  assert.equal((await fresh).type, 'result')
  assert.equal(session.busy, false)
})

test('errors release the session for retry and unexpected provenance fails closed', async () => {
  let count = 0
  const session = createTextAnalysisSession(async () => {
    if (++count === 1) return { ok: false, status: 503, json: async () => ({ error: { code: 'ANALYSIS_UNAVAILABLE' } }) }
    if (count === 2) return response({ ...result, source: 'ocr' })
    return response()
  })
  assert.deepEqual(await session.submit('{}', 'en'), { type: 'error', message: 'unavailable' })
  assert.deepEqual(await session.submit('{}', 'en'), { type: 'error', message: 'unexpected' })
  assert.equal((await session.submit('{}', 'en')).type, 'result')
})

test('text-analysis locales have matching keys and translated form states', () => {
  const english = textAnalysisLocale('en')
  for (const locale of ['te', 'hi']) {
    const translated = textAnalysisLocale(locale)
    assert.deepEqual(Object.keys(translated), Object.keys(english))
    assert.ok(Object.values(translated).every(Boolean))
    for (const key of ['title', 'label', 'loading', 'cancel', 'busy', 'result', 'allergenNotice']) {
      assert.notEqual(translated[key], english[key])
    }
  }
})
