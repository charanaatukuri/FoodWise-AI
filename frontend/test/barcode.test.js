import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { cleanBarcode, createReader, lookupProduct } from '../src/barcode.js'
import { packetFacts } from '../src/comparePackets.js'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'
import { uiLocale } from '../src/uiLocales.js'

const product = {
  barcode: '8901764092206', productName: 'Maaza', brands: 'Coca-Cola', quantity: '600 ml', labelText: 'Ingredients: Water',
  missing: ['nutrition'], omitted: ['salt'], source: 'open_food_facts', savedOn: '2026-12-18',
}
const answer = (status, data) => async () => new Response(JSON.stringify({ data }), { status })

test('checks length and check digit, and accepts spaces and Indian digits', () => {
  for (const [typed, code] of [['8901764092206', '8901764092206'], ['8 901764 092206', '8901764092206'],
    ['८९०१७६४०९२२०६', '8901764092206'], ['౯౦౧౬౨౬౦౨', '90162602'], ['036000291452', '036000291452']]) {
    assert.equal(cleanBarcode(typed), code)
  }
  for (const bad of ['', null, '8901764092207', '123', '89017640922061', 'abcdefgh']) assert.equal(cleanBarcode(bad), null)
})

test('maps lookup answers, and treats no internet like a missing product', async () => {
  const find = send => lookupProduct('8901764092206', 'te', undefined, send)
  assert.deepEqual(await find(answer(200, product)), { type: 'product', product })
  assert.equal((await find(answer(422))).type, 'invalid')
  for (const send of [answer(404), answer(503), answer(200, {}), answer(200, { ...product, labelText: '' }),
    async () => { throw new TypeError('offline') }, async () => new Response('<html>')]) {
    assert.equal((await find(send)).type, 'missing')
  }
})

// Draws an EAN-13 as grey levels, the form the camera and photo paths hand to the reader.
test('the reader decodes EAN-13 and EAN-8 images', async () => {
  const left = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
  const right = left.map(bits => bits.replace(/./g, bit => bit === '1' ? '0' : '1'))
  const mirrored = right.map(bits => [...bits].reverse().join(''))
  const parity = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
  const bars = code => {
    const digits = [...code].map(Number)
    const long = digits.length === 13
    const [first, second] = long ? [digits.slice(1, 7), digits.slice(7)] : [digits.slice(0, 4), digits.slice(4)]
    return '101' + first.map((digit, index) => (long && parity[digits[0]][index] === 'G' ? mirrored : left)[digit]).join('')
      + '01010' + second.map(digit => right[digit]).join('') + '101'
  }
  const { BinaryBitmap, HybridBinarizer, RGBLuminanceSource } = await import('@zxing/library')
  const reader = await createReader()
  for (const code of ['8901764092206', '90162602']) {
    const modules = '0'.repeat(12) + bars(code) + '0'.repeat(12)
    const width = modules.length * 3
    const grey = new Uint8ClampedArray(width * 90).map((_, index) => modules[Math.floor(index % width / 3)] === '1' ? 0 : 255)
    const bitmap = new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(grey, width, 90)))
    assert.equal(cleanBarcode(reader.decodeBitmap(bitmap).getText()), code)
  }
})

test('a comparison shows the product name when there is one', () => {
  assert.equal(packetFacts({ productName: 'Maaza', original_text: 'Ingredients: Water' }).preview, 'Maaza')
  assert.equal(packetFacts({ original_text: 'Ingredients: Water' }).preview, 'Ingredients: Water')
})

test('shows the source, name, left-out values and scan options in all three languages', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null } })
  try {
    const { default: ProductSource } = await vite.ssrLoadModule('/src/ProductSource.jsx')
    const { default: BarcodeScan } = await vite.ssrLoadModule('/src/BarcodeScan.jsx')
    for (const language of ['en', 'te', 'hi']) {
      const ui = uiLocale(language)
      const text = textAnalysisLocale(language)
      const t = (key, values = {}) => (key.startsWith('ui.') ? ui[key.slice(3)] : text[key.slice(5)])
        .replace(/{{(\w+)}}/g, (_, name) => values[name])
      const html = renderToStaticMarkup(createElement(ProductSource, { product, t, language }))
      for (const part of ['Maaza', ui.fromOff, ui.noProductNutrition, ui.photoInstead, text.salt, '2026']) {
        assert.ok(html.includes(part), `${language} ${part}`)
      }
      assert.ok(!html.includes(ui.noProductIngredients))
    }
    const closed = renderToStaticMarkup(createElement(BarcodeScan, {}))
    const open = renderToStaticMarkup(createElement(BarcodeScan, { initiallyOpen: true }))
    assert.match(closed, /ui\.scanBarcode/)
    for (const key of ['ui.useCamera', 'ui.barcodePhoto', 'ui.barcodeNumber', 'ui.findProduct']) assert.ok(open.includes(key), key)
  } finally {
    await vite.close()
  }
})
