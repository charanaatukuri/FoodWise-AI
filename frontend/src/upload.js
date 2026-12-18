const supported = new Set(['image/jpeg', 'image/png', 'image/webp'])
// Phone originals are often over 5 MB. They are made smaller in the browser before sending.
export const maxImageBytes = 30 * 1024 * 1024
const maxSide = 2048
const maxPixels = 1_048_576
export const maxLabelPhotos = 3
export const minFreshnessPhotos = 2
export const maxFreshnessPhotos = 6

const validFile = file => supported.has(file.type) && file.size > 0 && file.size <= maxImageBytes

export function validFiles(files) {
  return files.length >= 1 && files.length <= maxLabelPhotos && files.every(validFile)
}

const sameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

// Good photos are kept even when another one in the same selection is refused.
export function addFiles(current, added, max) {
  const files = [...current]
  let error = null
  for (const file of added) {
    if (!supported.has(file.type)) error = 'badType'
    else if (file.size === 0 || file.size > maxImageBytes) error = 'badSize'
    else if (files.some(existing => sameFile(existing, file))) continue
    else if (files.length >= max) error = 'tooMany'
    else files.push(file)
  }
  return { files, error }
}

// Only real OCR pages supply editable label evidence.
export function scanOutcome(data) {
  if (data?.mock === true) return { type: 'notConnected' }
  if (!Array.isArray(data?.pages)) return { type: 'error', message: 'sendError' }
  const text = data.pages.map(page => typeof page?.rawText === 'string' ? page.rawText.trim() : '')
    .filter(Boolean).join('\n')
  if (!text) return { type: 'unreadable' }
  const needsRetake = data.pages.some(page => !page?.rawText?.trim() || page.qualityIssues?.includes('check_photo_quality'))
  return needsRetake ? { type: 'text', text, needsRetake } : { type: 'text', text }
}

export function errorMessage(status) {
  if (status === 413) return 'tooLarge'
  if (status === 415 || status === 422) return 'invalidImage'
  if (status === 429) return 'busy'
  if (status === 503 || status === 502) return 'unavailable'
  if (status === 504) return 'timeout'
  return 'sendError'
}

// The service drops whole rows and columns from anything larger than this, which can hurt small print.
export function fitSize(width, height) {
  const scale = Math.min(1, maxSide / Math.max(width, height), Math.sqrt(maxPixels / (width * height)))
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) }
}

// Smooth resizing keeps small print readable, and drawing the bitmap applies the phone's rotation.
export async function preparePhoto(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const { width, height } = fitSize(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, width, height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, width, height)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95))
    if (!blob) throw new Error('Image could not be prepared')
    return blob
  } finally {
    bitmap.close()
  }
}

// Each turn starts from the first photo, so turning many times does not wear it down.
const originals = new WeakMap()
const maxRotatedSide = 3000

export const quarterTurn = (degrees, change) => (((degrees + change) % 360) + 360) % 360

export function rotatedSize(width, height, degrees) {
  const scale = Math.min(1, maxRotatedSide / Math.max(width, height))
  const size = [width, height].map(side => Math.max(1, Math.round(side * scale)))
  const [across, down] = degrees % 180 ? [size[1], size[0]] : size
  return { width: across, height: down, drawWidth: size[0], drawHeight: size[1] }
}

export async function rotatePhoto(file, change) {
  const { source, degrees: before } = originals.get(file) ?? { source: file, degrees: 0 }
  const degrees = quarterTurn(before, change)
  if (degrees === 0) return source
  const bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' })
  try {
    const { width, height, drawWidth, drawHeight } = rotatedSize(bitmap.width, bitmap.height, degrees)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, width, height)
    context.imageSmoothingQuality = 'high'
    context.translate(width / 2, height / 2)
    context.rotate(degrees * Math.PI / 180)
    context.drawImage(bitmap, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95))
    if (!blob) throw new Error('Photo could not be rotated')
    const turned = new File([blob], source.name, { type: 'image/jpeg', lastModified: source.lastModified })
    originals.set(turned, { source, degrees })
    return turned
  } finally {
    bitmap.close()
  }
}
