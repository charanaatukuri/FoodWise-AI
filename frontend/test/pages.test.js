import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { loadConfigFromFile } from 'vite'
import { apiUrl, rememberedAddress } from '../src/pages.js'

test('API requests go to the same address locally and to the configured one online', () => {
  assert.equal(apiUrl('/api/food/scan'), '/api/food/scan')
  for (const base of ['https://api.example.com', 'https://api.example.com/', ' https://api.example.com// ']) {
    assert.equal(apiUrl('/api/food/scan', base), 'https://api.example.com/api/food/scan')
  }
})

test('every request uses the configured address', () => {
  for (const file of ['App.jsx', 'LabelScan.jsx', 'barcode.js', 'textAnalysis.js']) {
    const source = readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')
    assert.match(source, /apiUrl\(['`]\/api\//, file)
    assert.doesNotMatch(source, /(?:fetch|send)\(['`]\/api\//, file)
  }
})

test('the address is restored before any other file reads it', () => {
  const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8')
  assert.match(main.match(/^import .*$/m)[0], /'\.\/pages\.js'/)
})

test('a page opened directly on GitHub Pages is opened again after the redirect', () => {
  const storage = value => {
    const store = new Map(value ? [['foodwise.address', value]] : [])
    return { getItem: key => store.get(key) ?? null, removeItem: key => store.delete(key) }
  }
  const once = storage('/FoodWise-AI/assisted/my-allergies?lang=te')
  assert.equal(rememberedAddress(once, '/FoodWise-AI'), '/FoodWise-AI/assisted/my-allergies?lang=te')
  assert.equal(rememberedAddress(once, '/FoodWise-AI'), null)
  for (const other of [null, '/other/page', '//example.com/', 'https://example.com/FoodWise-AI/']) {
    assert.equal(rememberedAddress(storage(other), '/FoodWise-AI'), null)
  }
  assert.equal(rememberedAddress(storage('//example.com/'), '/'), null)
  assert.equal(rememberedAddress({ getItem() { throw new Error('blocked') } }), null)
})

test('the Pages build and its 404 page use the same base, and local runs use none', async () => {
  const base = async mode => (await loadConfigFromFile({ command: 'build', mode })).config.base
  assert.equal(await base('pages'), '/FoodWise-AI/')
  assert.equal(await base('production'), '/')
  assert.match(readFileSync(new URL('../public/404.html', import.meta.url), 'utf8'), /location\.replace\('\/FoodWise-AI\/'\)/)
})
