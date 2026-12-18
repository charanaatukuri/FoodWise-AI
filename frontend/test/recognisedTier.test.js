import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { countIngredients, countKey } from '../src/labelFacts.js'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'

const names = JSON.parse(readFileSync(new URL('../../ai-service/ingredients/off_taxonomy_v1.json', import.meta.url), 'utf8'))
const column = name => names.fields.indexOf(name)

test('counts separate explained, recognised, unclear and unknown names', () => {
  const nodes = ['confirmed', 'recognised', 'spelling', 'ambiguous', 'conflict', 'unknown'].map(status => ({ status }))
  const counts = countIngredients([{ status: 'confirmed', children: nodes }])
  assert.deepEqual(counts, { explained: 2, recognised: 1, check: 3, unknown: 1, total: 7 })
  assert.equal(countKey(counts), 'overviewCountCheck')
  assert.equal(countKey(countIngredients([{ status: 'unknown' }])), 'overviewCount')
})

test('every category, additive class and allergen in the names file has copy in three languages', () => {
  const keys = new Set(names.entries.flatMap(entry =>
    [`category_${entry[column('category')]}`, ...entry[column('additive_classes')], ...entry[column('allergens')]]))
  for (const language of ['en', 'te', 'hi']) {
    const copy = textAnalysisLocale(language)
    for (const key of keys) assert.ok(copy[key], `${language} ${key}`)
  }
})

test('recognised names show their category and credit, and never health text', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null } })
  try {
    const { default: TextAnalysisResult } = await vite.ssrLoadModule('/src/TextAnalysisResult.jsx')
    for (const language of ['en', 'te', 'hi']) {
      const copy = textAnalysisLocale(language)
      const t = (key, values = {}) => (copy[key] ?? values.defaultValue ?? key).replace(/{{(\w+)}}/g, (_, name) => values[name])
      const section = data => ({ status: 'partial', data })
      const html = renderToStaticMarkup(createElement(TextAnalysisResult, { t, language, result: {
        original_text: '', allergens: section({}), nutrition: section({}), whole_packet: section({}), consumption: null,
        ingredients: section({ ingredients: [
          { status: 'recognised', ingredient: { name: 'tomato powder', original_text: 'tomato powder' }, children: [], candidates: [],
            health: null, recognised: { names: { en: 'tomato powder' }, category: 'vegetable', additive_classes: [] } },
          { status: 'spelling', suggestion: 'sugar', ingredient: { name: 'Sugr', original_text: 'Sugr' }, children: [], candidates: [], health: null },
        ] }),
      } }))
      for (const text of [`${copy.category_vegetable}. ${copy.noCheckedHealth}`, copy.offCredit, t('probably', { name: 'sugar' }),
        t('overviewCountCheck', { explained: 0, recognised: 1, check: 1, unknown: 0 })]) assert.ok(html.includes(text), `${language} ${text}`)
      assert.doesNotMatch(html, /analysis-health/)
    }
  } finally {
    await vite.close()
  }
})
