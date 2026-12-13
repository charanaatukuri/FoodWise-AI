import assert from 'node:assert/strict'
import { test } from 'node:test'
import { errorMessage, maxImageBytes, validFiles } from '../src/upload.js'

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
