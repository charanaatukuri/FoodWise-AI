const supported = new Set(['image/jpeg', 'image/png', 'image/webp'])
export const maxImageBytes = 5 * 1024 * 1024

export function validFiles(files) {
  return files.length >= 1 && files.length <= 3 &&
    files.every(file => supported.has(file.type) && file.size > 0 && file.size <= maxImageBytes)
}

export function errorMessage(status) {
  if (status === 413) return 'tooLarge'
  if (status === 415 || status === 422) return 'invalidImage'
  if (status === 429) return 'busy'
  if (status === 503 || status === 502) return 'unavailable'
  if (status === 504) return 'timeout'
  return 'sendError'
}
