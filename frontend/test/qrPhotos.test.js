import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { inflateSync } from 'node:zlib'
import { BarcodeFormat, DataMatrixWriter } from '@zxing/library'
import { createReader, readBarcodePhoto, readPicture } from '../src/barcode.js'
import { inverted } from '../src/barcodeImage.js'

// The pictures come from scripts/make-qr-fixtures.js. They go through readBarcodePhoto with a small stand-in canvas,
// so the sizes, the white background and the order of the steps are all tested.
const folder = new URL('./fixtures/qr/', import.meta.url)
const kinds = ['clean', 'photo', 'small', 'rotated', 'borderless', 'transparent']
const product = { type: 'product', code: '8901058000290' }
const expected = { digits: product, gs1: product, website: { type: 'other' } }

// Reads the PNG files that the script writes: 8 bits, grey or grey with transparency.
function open(name) {
  const file = readFileSync(new URL(name, folder))
  const [width, height, channels] = [file.readUInt32BE(16), file.readUInt32BE(20), file[25] === 4 ? 2 : 1]
  const data = []
  for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
    if (file.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)))
  }
  const raw = inflateSync(Buffer.concat(data))
  const line = width * channels
  const points = new Uint8Array(line * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < line; x++) {
    const above = raw[y * (line + 1)] === 2 ? points[(y - 1) * line + x] : 0
    points[y * line + x] = raw[y * (line + 1) + 1 + x] + above
  }
  return { width, height, channels, points, close() {} }
}

// Like a browser canvas: a new size clears it to see-through black, and a smaller copy averages the points.
function fakeCanvas() {
  let [data, background, mirrored] = [null, null, false]
  const canvas = { width: 0, height: 0, getContext: () => context }
  const context = {
    fillRect() { background = context.fillStyle === '#fff' ? 255 : 0 },
    setTransform(a) { mirrored = a < 0 },
    drawImage(image, sx, sy, sw, sh, dx, dy, width, height) {
      data = new Uint8ClampedArray(width * height * 4)
      const steps = Math.max(1, Math.ceil(sw / width))
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        let sum = 0
        for (let j = 0; j < steps; j++) for (let i = 0; i < steps; i++) {
          const u = Math.min(image.width - 1, Math.floor(sx + (x + (i + .5) / steps) * sw / width))
          const v = Math.min(image.height - 1, Math.floor(sy + (y + (j + .5) / steps) * sh / height))
          const at = (v * image.width + u) * image.channels
          const solid = image.channels === 2 ? image.points[at + 1] / 255 : 1
          sum += image.points[at] * solid + (background ?? 0) * (1 - solid)
        }
        data.fill(sum / steps ** 2, 4 * (y * width + (mirrored ? width - 1 - x : x)), 4 * (y * width + (mirrored ? width - 1 - x : x)) + 3)
      }
      background = null
    },
    getImageData: (x, y, width, height) => ({ data, width, height }),
  }
  return canvas
}

async function inBrowser(detector, run) {
  const before = { document: globalThis.document, createImageBitmap: globalThis.createImageBitmap, BarcodeDetector: globalThis.BarcodeDetector }
  Object.assign(globalThis, { document: { createElement: fakeCanvas }, createImageBitmap: async file => file, BarcodeDetector: detector })
  try { return await run() } finally { Object.assign(globalThis, before) }
}

test('every QR picture is in the folder', () => {
  const names = Object.keys(expected).flatMap(name => kinds.map(kind => `${name}-${kind}.png`))
  assert.deepEqual(readdirSync(folder).filter(name => name.endsWith('.png')).sort(), names.sort())
})

for (const [name, answer] of Object.entries(expected)) {
  for (const kind of kinds) {
    test(`an uploaded QR code is read: ${name}, ${kind}`, async () => {
      assert.deepEqual(await inBrowser(undefined, () => readBarcodePhoto(open(`${name}-${kind}.png`))), answer)
    })
  }
}

test('the built-in reader is asked for QR codes, and its answer is kept when zxing finds nothing', async () => {
  let asked = null
  const detector = value => class {
    static async getSupportedFormats() { return ['ean_13', 'ean_8', 'upc_a', 'qr_code', 'data_matrix'] }
    constructor({ formats }) { asked = formats }
    async detect() { return value ? [{ format: 'qr_code', rawValue: value }] : [] }
  }
  const empty = { width: 300, height: 200, channels: 1, points: new Uint8Array(60000).fill(200), close() {} }
  const read = value => inBrowser(detector(value), () => readBarcodePhoto(empty))
  assert.deepEqual(await read('https://id.gs1.org/01/08901058000290'), product)
  assert.ok(asked.includes('qr_code') && asked.includes('data_matrix'))
  assert.deepEqual(await read('https://www.example.com/'), { type: 'other' })
  assert.equal(await read(null), null)
})

test('reads Data Matrix codes, and codes that are white on a dark pack', async () => {
  const reader = await createReader()
  const matrix = new DataMatrixWriter().encode('https://id.gs1.org/01/08901058000290', BarcodeFormat.DATA_MATRIX, 0, 0)
  const [module, edge] = [8, 4]
  const side = (matrix.getWidth() + 2 * edge) * module
  const dark = (x, y) => x >= 0 && y >= 0 && x < matrix.getWidth() && y < matrix.getHeight() && matrix.get(x, y)
  const image = { width: side, height: side, grey: new Uint8ClampedArray(side * side).map((_, index) =>
    dark(Math.floor(index % side / module) - edge, Math.floor(index / side / module) - edge) ? 30 : 220) }
  for (const view of [image, inverted(image)]) {
    assert.deepEqual(await readPicture(reader, { stripes: [() => view], squares: [() => view] }), product)
  }
})
