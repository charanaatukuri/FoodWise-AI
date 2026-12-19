import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { BarcodeFormat, EncodeHintType, QRCodeWriter } from '@zxing/library'
import { betterCamera, cleanBarcode, createAgreement, createReader, guideArea, lookupProduct, productInCode, readingsNeeded,
  readPicture } from '../src/barcode.js'
import { barsOf, flipped, leastLikeness, likenessOf, turned } from '../src/barcodeImage.js'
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

// Grey pictures, the form the camera and photo paths hand to the reader.
function striped(code, { module = 3, height = 90, blur = 0 } = {}) {
  const bits = '0'.repeat(12) + barsOf(code) + '0'.repeat(12)
  const width = bits.length * module
  const sharp = Array.from({ length: width }, (_, x) => bits[Math.floor(x / module)] === '1' ? 40 : 205)
  const row = sharp.map((_, x) => {
    const near = sharp.slice(Math.max(0, x - blur), x + blur + 1)
    return near.reduce((sum, value) => sum + value, 0) / near.length
  })
  return { grey: new Uint8ClampedArray(width * height).map((_, index) => row[index % width]), width, height }
}

function square(text, module = 6) {
  const matrix = new QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 0, 0, new Map([[EncodeHintType.MARGIN, 4]]))
  const side = matrix.getWidth() * module
  return { width: side, height: side, grey: new Uint8ClampedArray(side * side)
    .map((_, index) => matrix.get(Math.floor(index % side / module), Math.floor(index / side / module)) ? 30 : 215) }
}
const pointing = image => readPicture(reader, { stripes: [() => image], squares: [() => image] })
const reader = await createReader()

test('takes the product number from a GS1 link and from plain digits only', () => {
  for (const [text, code] of [
    ['https://id.gs1.org/01/08901764092206', '8901764092206'],
    ['https://example.com/in/01/08901764092206/10/ABC?17=271231', '8901764092206'],
    ['HTTP://example.com/01/08901764092206#more', '8901764092206'],
    // An EAN-8 and an UPC-A, filled up with zeros.
    ['https://id.gs1.org/01/00000090162602', '90162602'],
    ['https://id.gs1.org/01/00036000291452', '0036000291452'],
    ['010890176409220617271231', '8901764092206'], ['(01)08901764092206(10)A1', '8901764092206'],
    ['8901764092206', '8901764092206'], [' 90162602 ', '90162602'],
  ]) assert.equal(productInCode(text), code, text)
  for (const text of [
    'https://id.gs1.org/01/08901764092207', '8901764092207', // Wrong check digit.
    'https://id.gs1.org/01/18901764092203', // A box of packets.
    '(01)08901764092207', 'https://id.gs1.org/01/8901764092206', 'https://id.gs1.org/01/089017640922061',
    'https://example.com/offer', 'https://example.com/?next=/01/08901764092206',
    'upi://pay?pa=shop@bank&am=20', 'https://foscos.fssai.gov.in/', '', null,
  ]) assert.equal(productInCode(text), null, String(text))
})

test('reads EAN-13, EAN-8 and UPC-A pictures straight, sideways and mirrored', async () => {
  for (const code of ['8901764092206', '90162602', '036000291452']) {
    const image = striped(code)
    for (const [name, change] of Object.entries({ straight: same => same, turned, flipped, both: same => turned(flipped(same)) })) {
      const answer = await pointing(change(image))
      // An UPC-A is an EAN-13 that starts with zero.
      assert.equal(answer?.code.padStart(13, '0'), code.padStart(13, '0'), `${code} ${name}`)
    }
  }
})

test('reads a blurred barcode that the plain picture does not show', async () => {
  const image = striped('8901764092206', { module: 6, blur: 4 })
  assert.equal(reader.stripes(image), null)
  assert.equal((await pointing(image))?.code, '8901764092206')
})

test('reads a GS1 QR code, and says when a QR code is not a product', async () => {
  const link = square('https://id.gs1.org/01/08901764092206')
  assert.deepEqual(await pointing(link), { type: 'product', code: '8901764092206' })
  assert.deepEqual(await pointing(flipped(link)), { type: 'product', code: '8901764092206' })
  assert.deepEqual(await pointing(square('https://example.com/offer')), { type: 'other' })
  assert.equal(await pointing({ width: 200, height: 100, grey: new Uint8ClampedArray(20000).fill(120) }), null)
})

test('a number whose bars do not look like the picture is refused', () => {
  const image = striped('8901764092206')
  const points = [12, 12 + 95].map((module, index) => ({ getX: () => (module + (index ? -1.5 : 1.5)) * 3, getY: () => 45 }))
  assert.ok(likenessOf(image, '8901764092206', points) > leastLikeness)
  for (const wrong of ['8901764092305', '3948764175022']) assert.ok(likenessOf(image, wrong, points) < leastLikeness, wrong)
})

test('the camera trusts a striped barcode after agreeing readings, and a square code at once', () => {
  const read = code => ({ type: 'product', code, striped: true })
  const agreement = createAgreement()
  const answers = ['8901764092206', '96115022', '8901764092206', '8901764092206', '8901764092206'].map(code => agreement.add(read(code)))
  assert.deepEqual(answers.map(answer => answer?.code ?? null), [null, null, null, null, '8901764092206'])
  assert.equal(readingsNeeded, 3)
  assert.equal(createAgreement().add({ type: 'product', code: '90162602' }).code, '90162602')
  const forgets = createAgreement()
  forgets.add(read('90162602'))
  for (let miss = 0; miss < 13; miss++) forgets.add(null)
  assert.equal(forgets.waiting, false)
})

test('reads only the guide box, in the part of the video that is shown', () => {
  // A wide video in a 4 by 3 frame: the sides are cut off.
  const area = guideArea(1280, 720, 400, 300)
  assert.deepEqual(Object.values(area).map(Math.round), [227, 144, 826, 432])
  assert.equal(guideArea(640, 480, 0, 0).height, 480 * .6)
})

test('prefers a rear or plugged-in camera to the built-in front one', () => {
  const front = { deviceId: 'a', label: 'Integrated Webcam' }
  const usb = { deviceId: 'b', label: 'USB Camera' }
  const rear = { deviceId: 'c', label: 'Rear Camera' }
  assert.equal(betterCamera([front, usb], 'a'), 'b')
  assert.equal(betterCamera([front, usb, rear], 'a'), 'c')
  assert.equal(betterCamera([front, rear], 'c'), null)
  assert.equal(betterCamera([front, { deviceId: 'd', label: 'OBS Virtual Camera' }], 'a'), null)
  assert.equal(betterCamera([{ deviceId: 'a', label: '720p HD Camera' }], 'a'), null)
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
