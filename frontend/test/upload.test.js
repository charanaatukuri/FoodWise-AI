import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addFiles, errorMessage, fitSize, maxImageBytes, quarterTurn, rotatedSize, scanOutcome, validFiles } from '../src/upload.js'

test('checks type, count and size before uploading', () => {
  const png = { type: 'image/png', size: maxImageBytes }
  assert.equal(validFiles([png]), true)
  assert.equal(validFiles([png, png, png, png]), false)
  assert.equal(validFiles([{ ...png, size: maxImageBytes + 1 }]), false)
  assert.equal(validFiles([{ ...png, type: 'text/plain' }]), false)
  assert.equal(validFiles([]), false)
})

test('maps upstream failures to localized message keys', () => {
  assert.equal(errorMessage(503), 'unavailable')
  assert.equal(errorMessage(504), 'timeout')
  assert.equal(errorMessage(415), 'invalidImage')
  assert.equal(errorMessage(429), 'busy')
})

test('keeps good photos, refuses bad ones and never exceeds the limit', () => {
  const photo = (name, extra) => ({ name, type: 'image/jpeg', size: 10, lastModified: 1, ...extra })
  const [a, b, c] = ['a', 'b', 'c'].map(name => photo(name))
  assert.deepEqual(addFiles([a], [b], 3), { files: [a, b], error: null })
  assert.deepEqual(addFiles([a], [photo('a')], 3), { files: [a], error: null })
  assert.deepEqual(addFiles([a], [photo('x', { type: 'image/heic' }), b], 3), { files: [a, b], error: 'badType' })
  assert.deepEqual(addFiles([], [photo('x', { size: maxImageBytes + 1 })], 3), { files: [], error: 'badSize' })
  assert.deepEqual(addFiles([a, b], [c], 2), { files: [a, b], error: 'tooMany' })
})

test('never treats the mock fixture as label text and reads real pages', () => {
  const pages = [{ rawText: 'Ingredients: Sugar\n' }, { rawText: ' ' }, { rawText: 'EXP 09/04/2027' }]
  assert.deepEqual(scanOutcome({ mock: true, pages }), { type: 'notConnected' })
  assert.deepEqual(scanOutcome({ mock: false, pages }), { type: 'text', text: 'Ingredients: Sugar\nEXP 09/04/2027', needsRetake: true })
  assert.deepEqual(scanOutcome({ mock: false, pages: [{ rawText: '' }] }), { type: 'unreadable' })
  assert.equal(scanOutcome(null).type, 'error')
})

test('fits photos inside the size the service reads without dropping pixels', () => {
  assert.deepEqual(fitSize(800, 600), { width: 800, height: 600 })
  for (const [width, height] of [[4000, 3000], [3000, 4000], [9000, 500], [1025, 1024], [20000, 1]]) {
    const size = fitSize(width, height)
    assert.ok(size.width * size.height <= 1_048_576 && Math.max(size.width, size.height) <= 2048)
    assert.ok(size.width >= 1 && size.height >= 1)
  }
})

test('an unreadable photo never fills the text box', () => {
  const unreadable = { rawText: '', status: 'no_text', qualityIssues: ['unreadable'] }
  assert.deepEqual(scanOutcome({ mock: false, pages: [unreadable] }), { type: 'unreadable' })
  assert.deepEqual(scanOutcome({ mock: false, pages: [{ rawText: 'Sugar' }, unreadable] }),
    { type: 'text', text: 'Sugar', needsRetake: true })
})

test('turns add up, return to the start and swap the sides', () => {
  assert.equal(quarterTurn(0, -90), 270)
  assert.equal(quarterTurn(270, 90), 0)
  assert.equal([90, 90, 90, 90].reduce(quarterTurn, 0), 0)
  assert.deepEqual(rotatedSize(800, 600, 90), { width: 600, height: 800, drawWidth: 800, drawHeight: 600 })
  assert.deepEqual(rotatedSize(800, 600, 180), { width: 800, height: 600, drawWidth: 800, drawHeight: 600 })
  assert.deepEqual(rotatedSize(6000, 4000, 270), { width: 2000, height: 3000, drawWidth: 3000, drawHeight: 2000 })
})
