// Draws the QR test pictures in test/fixtures/qr. Run from the frontend folder: node scripts/make-qr-fixtures.js
import { mkdirSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { BarcodeFormat, EncodeHintType, QRCodeWriter } from '@zxing/library'

const folder = new URL('../test/fixtures/qr/', import.meta.url)
const texts = {
  digits: '8901058000290',
  gs1: 'https://id.gs1.org/01/08901058000290',
  website: 'https://www.example.com/offers/summer',
}

// channels: 1 is grey, 2 is grey with transparency.
function png(width, height, channels, valueAt) {
  const line = width * channels
  const raw = Buffer.alloc((line + 1) * height)
  for (let y = 0; y < height; y++) {
    // Each point is saved as its difference from the one above, which keeps the files small.
    raw[y * (line + 1)] = y ? 2 : 0
    for (let x = 0; x < width; x++) for (let channel = 0; channel < channels; channel++) {
      const above = y ? valueAt(x, y - 1, channel) : 0
      raw[y * (line + 1) + 1 + x * channels + channel] = valueAt(x, y, channel) - above
    }
  }
  const chunk = (name, data) => {
    const body = Buffer.concat([Buffer.from(name), data])
    const size = Buffer.alloc(4)
    const check = Buffer.alloc(4)
    size.writeUInt32BE(data.length)
    check.writeUInt32BE(crc32(body))
    return Buffer.concat([size, body, check])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = channels === 1 ? 0 : 4
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

function matrixOf(text, margin) {
  const matrix = new QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 0, 0, new Map([[EncodeHintType.MARGIN, margin]]))
  return { size: matrix.getWidth(), dark: (x, y) => x >= 0 && y >= 0 && x < matrix.getWidth() && y < matrix.getWidth() && matrix.get(x, y) }
}

// The code turned by an angle on a pack, with light falling off to one side and soft edges.
function onPack(text, { width, height, module, degrees, middle = [.5, .5] }) {
  const { size, dark } = matrixOf(text, 4)
  const angle = degrees * Math.PI / 180
  const at = (x, y) => {
    const [dx, dy] = [x - width * middle[0], y - height * middle[1]]
    const u = (dx * Math.cos(angle) + dy * Math.sin(angle)) / module + size / 2
    const v = (-dx * Math.sin(angle) + dy * Math.cos(angle)) / module + size / 2
    if (u < 0 || v < 0 || u >= size || v >= size) return 120
    return dark(Math.floor(u), Math.floor(v)) ? 35 : 225
  }
  const grey = new Uint8Array(width * height)
  const soft = [-.4, 0, .4].map(step => step * Math.max(1, module / 4))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sum = 0
    for (const a of soft) for (const b of soft) sum += at(x + a, y + b)
    grey[y * width + x] = sum / 9 * (1 - .35 * x / width)
  }
  return png(width, height, 1, (x, y) => grey[y * width + x])
}

function plain(text, { module, margin }) {
  const { size, dark } = matrixOf(text, margin)
  return png(size * module, size * module, 1, (x, y) => dark(Math.floor(x / module), Math.floor(y / module)) ? 0 : 255)
}

// Many QR makers save black squares on a see-through background.
function seeThrough(text, { module }) {
  const { size, dark } = matrixOf(text, 4)
  return png(size * module, size * module, 2, (x, y, channel) => channel && dark(Math.floor(x / module), Math.floor(y / module)) ? 255 : 0)
}

mkdirSync(folder, { recursive: true })
for (const [name, text] of Object.entries(texts)) {
  const pictures = {
    clean: plain(text, { module: 20, margin: 4 }),
    photo: onPack(text, { width: 3000, height: 2250, module: 26, degrees: 4, middle: [.42, .55] }),
    small: plain(text, { module: 3, margin: 4 }),
    rotated: onPack(text, { width: 1000, height: 1000, module: 16, degrees: 35 }),
    borderless: plain(text, { module: 20, margin: 0 }),
    transparent: seeThrough(text, { module: 20 }),
  }
  for (const [kind, data] of Object.entries(pictures)) writeFileSync(new URL(`${name}-${kind}.png`, folder), data)
}
