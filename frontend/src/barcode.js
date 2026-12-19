import { flipped, halved, leastLikeness, likenessOf, sharpened, turned } from './barcodeImage.js'

// Barcodes are read in the browser. Only the number is sent to the service.

// Accepts spaces and Telugu or Hindi digits. Returns null when the length or check digit is wrong.
export function cleanBarcode(value) {
  const code = String(value ?? '').replace(/[\s-]/g, '').replace(/[०-९౦-౯]/g, digit => {
    const point = digit.charCodeAt(0)
    return String(point - (point >= 0x0c66 ? 0x0c66 : 0x0966))
  })
  if (!/^(?:\d{8}|\d{12,13})$/.test(code)) return null
  const total = [...code].reverse().reduce((sum, digit, place) => sum + Number(digit) * (place % 2 ? 3 : 1), 0)
  return total % 10 === 0 ? code : null
}

const stringOrNull = value => value === null || typeof value === 'string'

// Outcomes: product, missing (not found, offline or without label details) and invalid.
export async function lookupProduct(code, locale, signal, send = fetch) {
  let response, data
  try {
    response = await send(`/api/food/barcode/${code}`, { signal, headers: { 'Accept-Language': locale }, cache: 'no-store' })
    data = (await response.json())?.data
  } catch {
    return { type: 'missing' }
  }
  if (response.status === 422) return { type: 'invalid' }
  if (!response.ok || typeof data?.labelText !== 'string' || !data.labelText.trim()
    || ![data.productName, data.brands, data.quantity, data.savedOn].every(stringOrNull)
    || !Array.isArray(data.missing) || !Array.isArray(data.omitted)) return { type: 'missing' }
  return { type: 'product', product: data }
}

// The product number in a square code, or null when it holds something else, such as a website or a payment.
// A GS1 Digital Link is a web address with /01/ and a 14-digit number. A number on its own also counts.
export function productInCode(text) {
  const value = String(text ?? '').trim()
  const link = /^https?:\/\/[^?#]*\/01\/(\d{14})(?=[/?#]|$)/i.exec(value)
  if (!link) return cleanBarcode(value)
  // A number that starts with 1 to 9 is for a box of packets, not for one packet.
  const code = link[1].startsWith('0') ? cleanBarcode(link[1].slice(1)) : null
  // An EAN-8 is filled up with zeros.
  return code?.startsWith('00000') ? cleanBarcode(code.slice(5)) ?? code : code
}

// Loaded only when someone scans, because the reader is large.
export async function createReader() {
  const { BarcodeFormat, BinaryBitmap, DataMatrixReader, DecodeHintType, HybridBinarizer, MultiFormatOneDReader, QRCodeReader,
    RGBLuminanceSource } = await import('@zxing/library')
  const hints = new Map([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]],
    [DecodeHintType.TRY_HARDER, true],
  ])
  const stripes = new MultiFormatOneDReader(hints)
  const squares = [new QRCodeReader(), new DataMatrixReader()]
  const read = (reader, { grey, width, height }) => {
    try {
      return reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(grey, width, height))), hints)
    } catch {
      return null
    }
  }
  return {
    // The checked number of a striped barcode, or null.
    stripes(image) {
      const result = read(stripes, image)
      const code = result && cleanBarcode(result.getText())
      return code && likenessOf(image, code, result.getResultPoints()) >= leastLikeness ? code : null
    },
    // The text in a QR or Data Matrix code, or null.
    squares(image) {
      for (const reader of squares) {
        const result = read(reader, image)
        if (result) return result.getText()
      }
      return null
    },
  }
}

// One look at a picture: which way round it is, and how it is prepared.
const same = image => image
const ways = { straight: same, turned, flipped, both: image => flipped(turned(image)) }
const looks = {
  plain: same, light: image => sharpened(image, 6), strong: image => sharpened(image, 10),
}
const stripeLook = (way, look) => ({ kind: 'stripes', way, look })
const squareLook = way => ({ kind: 'squares', way, look: 'plain' })

// A few looks for each camera picture. Together they cover every way within about a second.
const cameraTurns = [
  [stripeLook('straight', 'plain'), stripeLook('straight', 'light')],
  [stripeLook('turned', 'plain'), stripeLook('straight', 'strong')],
  [squareLook('straight'), stripeLook('flipped', 'plain')],
  [stripeLook('turned', 'light'), stripeLook('straight', 'light')],
  [squareLook('flipped'), stripeLook('both', 'plain')],
  [stripeLook('flipped', 'light'), stripeLook('turned', 'strong')],
]

// Returns { type: 'product', code }, { type: 'other' } or null. A striped barcode says striped: true.
export function lookAt(reader, image, { kind, way, look }) {
  if (kind === 'squares') {
    const text = reader.squares(ways[way](halved(image)))
    return text === null ? null : squareAnswer(text)
  }
  const code = reader.stripes(looks[look](ways[way](image)))
  return code && { type: 'product', code, striped: true }
}

function squareAnswer(text) {
  const code = productInCode(text)
  return code ? { type: 'product', code } : { type: 'other' }
}

// A striped barcode counts after three readings in a row agree, because one blurred picture can give a wrong number.
// A square code corrects its own mistakes, so one reading is enough.
export const readingsNeeded = 3
export function createAgreement() {
  let last = null
  let count = 0
  let misses = 0
  return {
    get waiting() { return count > 0 },
    add(answer) {
      if (!answer?.striped) {
        // A single wrong reading is forgotten after about two seconds.
        misses += 1
        if (misses > 12) count = 0
        return answer
      }
      misses = 0
      count = answer.code === last ? count + 1 : 1
      last = answer.code
      return count >= readingsNeeded ? answer : null
    },
  }
}

const stripeFormats = ['ean_13', 'ean_8', 'upc_a']
// The reader built into Android Chrome and some other browsers, or null. It is faster and reads more.
async function nativeReader() {
  try {
    const known = await globalThis.BarcodeDetector?.getSupportedFormats() ?? []
    if (![...stripeFormats, 'qr_code'].every(format => known.includes(format))) return null
    const formats = [...stripeFormats, 'qr_code', 'data_matrix'].filter(format => known.includes(format))
    const detector = new globalThis.BarcodeDetector({ formats })
    return async canvas => {
      const codes = await detector.detect(canvas)
      // A packet can show both, so the striped barcode comes first.
      for (const { format, rawValue } of codes) {
        const code = stripeFormats.includes(format) && cleanBarcode(rawValue)
        if (code) return { type: 'product', code, striped: true }
      }
      const squares = codes.filter(({ format }) => !stripeFormats.includes(format)).map(({ rawValue }) => squareAnswer(rawValue))
      return squares.find(({ type }) => type === 'product') ?? squares[0] ?? null
    }
  } catch {
    return null
  }
}

function drawn(canvas, source, { x, y, width, height }, scale, mirror = false) {
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? canvas.width : 0, 0)
  context.drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height)
  return canvas
}

function greyOf(canvas) {
  const { data, width, height } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  const grey = new Uint8ClampedArray(width * height)
  for (let at = 0; at < grey.length; at++) grey[at] = (data[4 * at] * 77 + data[4 * at + 1] * 150 + data[4 * at + 2] * 29) >> 8
  return { grey, width, height }
}

// The share of the shown picture inside the guide box. index.css draws the box with the same numbers.
export const guide = { width: .86, height: .6 }
const enlarge = 2
const largest = 2400

// The part of the camera picture inside the guide box. The screen shows the middle of the picture and cuts off the rest.
export function guideArea(videoWidth, videoHeight, shownWidth, shownHeight) {
  const scale = Math.max(shownWidth / videoWidth, shownHeight / videoHeight) || 1
  const width = Math.min(videoWidth, (shownWidth || videoWidth) * guide.width / scale)
  const height = Math.min(videoHeight, (shownHeight || videoHeight) * guide.height / scale)
  return { x: (videoWidth - width) / 2, y: (videoHeight - height) / 2, width, height }
}

// Windows and phones name their cameras. A rear or plugged-in camera can be held close to a packet.
// Returns the id of a better camera than the current one, or null.
export function betterCamera(cameras, current) {
  const rank = ({ label = '' }) => /virtual|\bobs\b|infrared|\bir\b/i.test(label) ? 0 : /\b(?:rear|back|environment|world)\b/i.test(label) ? 4
    : /\b(?:external|usb|logitech|document)\b/i.test(label) ? 3 : /integrated|built-?in|facetime|\bfront\b|user/i.test(label) ? 1 : 2
  const now = cameras.find(({ deviceId }) => deviceId === current)
  const best = [...cameras].sort((a, b) => rank(b) - rank(a))[0]
  return now && best && rank(best) >= 3 && rank(best) > rank(now) ? best.deviceId : null
}

const end = stream => stream?.getTracks().forEach(track => track.stop())
const openCamera = deviceId => navigator.mediaDevices.getUserMedia({ audio: false, video: {
  ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }),
  width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ focusMode: 'continuous' }],
} })

// Each setting on its own, so a camera that refuses one still gets the others.
async function tune(track) {
  const can = track.getCapabilities?.() ?? {}
  if (can.focusMode?.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {})
  if (can.zoom?.max > 1) {
    await track.applyConstraints({ advanced: [{ zoom: Math.min(can.zoom.max, Math.max(can.zoom.min ?? 1, 2)) }] }).catch(() => {})
  }
  return can.torch ? on => track.applyConstraints({ advanced: [{ torch: on }] }) : null
}

const scanEvery = 150
const wait = time => new Promise(resolve => setTimeout(resolve, time))

/**
 * Shows the camera in video and calls found once with a checked number. other is called each time a square code
 * that is not a product is seen, and the camera goes on.
 * Returns { stop, cameras, current, torch }: the camera ids, the one in use, and a function for the light or null.
 */
export async function startCamera(video, { found, other, deviceId = null }) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera')
  const loading = nativeReader().then(async native => native ?? { reader: await createReader() })
  // Handled below. Without this, a failed camera would leave a second, unhandled error.
  loading.catch(() => {})
  let stream = await openCamera(deviceId).catch(error => {
    // The chosen camera was unplugged.
    if (deviceId && ['OverconstrainedError', 'NotFoundError'].includes(error?.name)) return openCamera(null)
    throw error
  })
  let done = false
  try {
    // Cameras have names only after the user has allowed one.
    const cameras = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(({ kind }) => kind === 'videoinput')
    const inUse = () => stream.getVideoTracks()[0].getSettings()
    const better = !deviceId && inUse().facingMode !== 'environment' && betterCamera(cameras, inUse().deviceId)
    if (better) {
      end(stream)
      stream = await openCamera(better).catch(() => openCamera(null))
    }
    video.srcObject = stream
    await video.play()
    const torch = await tune(stream.getVideoTracks()[0])
    const engine = await loading
    scan(engine)
    return { stop, torch, cameras: cameras.map(camera => camera.deviceId), current: inUse().deviceId }
  } catch (error) {
    stop()
    throw error
  }

  function stop() {
    done = true
    end(stream)
    // A newer scan may already use the same video.
    if (video.srcObject === stream) video.srcObject = null
  }

  // The next picture is taken only after the last one is finished, so scans never overlap.
  async function scan(engine) {
    const canvas = document.createElement('canvas')
    const agreement = createAgreement()
    let native = typeof engine === 'function' ? engine : null
    let reader = engine.reader
    let turn = 0
    let lucky = null
    while (!done) {
      const started = performance.now()
      // One bad picture must not end the scan.
      try {
        const { videoWidth, videoHeight } = video
        if (videoWidth && videoHeight && !document.hidden) {
          const area = guideArea(videoWidth, videoHeight, video.clientWidth, video.clientHeight)
          const scale = Math.min(enlarge, largest / Math.max(area.width, area.height))
          let answer = null
          if (native) {
            // The built-in reader finds any angle by itself, but not a mirror image.
            try {
              answer = await native(drawn(canvas, video, area, scale, !agreement.waiting && turn % 3 === 2))
            } catch {
              native = null
            }
          }
          if (!native) {
            reader ??= await createReader().catch(() => null)
            if (reader && !done) {
              const image = greyOf(drawn(canvas, video, area, scale))
              // What worked on the last picture is tried first.
              for (const look of [lucky, ...cameraTurns[turn % cameraTurns.length]].filter(Boolean)) {
                answer = lookAt(reader, image, look)
                lucky = answer?.striped ? look : null
                if (answer) break
              }
            }
          }
          turn += 1
          const agreed = agreement.add(answer)
          if (done) return
          if (agreed?.type === 'product') {
            stop()
            return found(agreed.code)
          }
          if (agreed?.type === 'other' && !agreement.waiting) other()
        }
      } catch { /* The next picture is tried. */ }
      await wait(Math.max(30, scanEvery - (performance.now() - started)))
    }
  }
}

// Looks at one picture in every way. Two readings must agree, unless there is only one reading in all.
export async function readPicture(reader, images, rest = async () => {}) {
  const seen = new Map()
  for (const image of images) {
    for (const way of Object.keys(ways)) {
      for (const look of Object.keys(looks)) {
        const answer = lookAt(reader, image(), stripeLook(way, look))
        if (answer) {
          const count = (seen.get(answer.code) ?? 0) + 1
          if (count > 1) return { type: 'product', code: answer.code }
          seen.set(answer.code, count)
        }
      }
      await rest()
    }
  }
  if (seen.size === 1) return { type: 'product', code: [...seen.keys()][0] }
  let other = null
  for (const image of images) {
    for (const way of ['straight', 'flipped']) {
      const answer = lookAt(reader, image(), squareLook(way))
      if (answer?.type === 'product') return answer
      other ??= answer
      await rest()
    }
  }
  return other
}

// A few sizes are tried, because thin bars can vanish in a small copy and blur in a large one. The middle is also enlarged.
const photoSides = [1600, 900, 2400]
export async function readBarcodePhoto(file) {
  const [native, reader] = await Promise.all([nativeReader(), createReader()])
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const canvas = document.createElement('canvas')
    const { width, height } = bitmap
    const whole = { x: 0, y: 0, width, height }
    const middle = guideArea(width, height, width, height)
    const parts = [
      ...photoSides.map(side => [whole, Math.min(1, side / Math.max(width, height))]),
      [middle, Math.min(enlarge, largest / Math.max(middle.width, middle.height))],
    ]
    if (native) {
      for (const mirror of [false, true]) {
        const answer = await native(drawn(canvas, bitmap, ...parts[0], mirror)).catch(() => null)
        if (answer?.type === 'product') return answer
      }
    }
    let last = {}
    const images = parts.map(part => () => {
      if (last.part !== part) last = { part, image: greyOf(drawn(canvas, bitmap, ...part)) }
      return last.image
    })
    return await readPicture(reader, images, () => wait(0))
  } finally {
    bitmap.close()
  }
}
