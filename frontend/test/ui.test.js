import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flattenIngredients, nutritionTable } from '../src/labelFacts.js'
import { basePath, isAssisted, modePath } from '../src/mode.js'
import { uiLocale } from '../src/uiLocales.js'

test('every screen has a matching assisted address', () => {
  for (const path of ['/', '/scan/ingredients', '/scan/freshness', '/analyze/text', '/my-allergies']) {
    assert.equal(isAssisted(path), false)
    assert.equal(isAssisted(modePath(path, true)), true)
    assert.equal(basePath(modePath(path, true)), path)
  }
  assert.equal(isAssisted('/assisted-other'), false)
})

test('interface copy is complete and keeps its placeholders in every language', () => {
  const english = uiLocale('en')
  const names = text => (text.match(/{{\w+}}/g) ?? []).sort()
  for (const language of ['te', 'hi']) {
    const translated = uiLocale(language)
    for (const [key, text] of Object.entries(english)) {
      assert.ok(translated[key], `${language} ${key}`)
      assert.notEqual(translated[key], text, `${language} ${key}`)
      assert.deepEqual(names(translated[key]), names(text), `${language} ${key}`)
    }
  }
})

test('nutrition columns appear only when the label supports them', () => {
  const printed = [{ nutrient: 'energy', basis: 'per_100_g', amount: { original_value: '480' } }]
  const packet = [{ nutrient: 'energy', status: 'value', value: '3012.480', unit: 'kJ' }]
  assert.equal(nutritionTable([], []), null)
  assert.deepEqual(nutritionTable(printed, []).columns, ['per_100_g'])
  const table = nutritionTable(printed, packet)
  assert.deepEqual(table.columns, ['per_100_g', 'packet'])
  assert.equal(table.rows.find(row => row.nutrient === 'fibre').cells.every(cell => !cell.total && !cell.printed?.length), true)
  assert.deepEqual(nutritionTable(printed, [{ ...packet[0], conflicted: true }]).columns, ['per_100_g'])
  const unstated = nutritionTable([{ ...printed[0], basis: 'unknown' }], [])
  assert.deepEqual(unstated.columns, ['unknown'])
  assert.equal(unstated.rows[0].cells[0].printed[0].original_value, '480')
  assert.equal(flattenIngredients([{ children: [{ children: [] }] }]).length, 2)
})
