// Barcodes are read in the browser. Only the number is sent to the service.
const photoSides = [1600, 900, 2400]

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

// Loaded only when someone scans, because the reader is large.
export async function createReader() {
  const [{ BrowserMultiFormatOneDReader }, { BarcodeFormat, DecodeHintType }] =
    await Promise.all([import('@zxing/browser'), import('@zxing/library')])
  return new BrowserMultiFormatOneDReader(new Map([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]],
    [DecodeHintType.TRY_HARDER, true],
  ]))
}

// Calls found once with a checked number. Returns a function that turns the camera off.
export async function startCamera(video, found) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('No camera')
  const reader = await createReader()
  let done = false
  const controls = await reader.decodeFromConstraints(
    { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }, video,
    (result, _error, running) => {
      const code = !done && result && cleanBarcode(result.getText())
      if (!code) return
      done = true
      running.stop()
      found(code)
    })
  return () => { done = true; controls.stop() }
}

// A few sizes are tried, because thin bars can vanish in a small copy and blur in a large one.
export async function readBarcodePhoto(file) {
  const reader = await createReader()
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    for (const side of photoSides) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d', { willReadFrequently: true }).drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      try {
        const code = cleanBarcode(reader.decodeFromCanvas(canvas).getText())
        if (code) return code
      } catch { /* Nothing readable at this size. */ }
    }
  } finally {
    bitmap.close()
  }
  return null
}
