import { apiUrl } from './pages.js'

const units = new Set(['packets', 'servings', 'g', 'mL'])
const statuses = new Set(['complete', 'partial', 'unavailable', 'ambiguous'])
const decimal = /^(?:0|[1-9][0-9]{0,6})(?:\.[0-9]{1,6})?$/
const maxBody = 128 * 1024
export const maxLabelLength = 16384

function asciiDigits(value) {
  return value.replace(/[०-९౦-౯]/g, digit => {
    const point = digit.charCodeAt(0)
    return String(point - (point >= 0x0c66 ? 0x0c66 : 0x0966))
  })
}

export function prepareTextRequest(text, amount, unit) {
  if (/^[\s\u0085\u001c-\u001f]*$/u.test(text)) return { error: 'emptyText', field: 'text' }
  if ([...text].length > maxLabelLength) return { error: 'longText', field: 'text' }
  const payload = { text }
  if (amount.trim()) {
    const value = asciiDigits(amount.trim())
    if (!decimal.test(value) || !units.has(unit)) return { error: 'badQuantity', field: 'amount' }
    const [whole, fraction = ''] = value.split('.')
    const maximum = unit === 'packets' || unit === 'servings' ? 10000n : 1000000n
    if (BigInt(whole) > maximum || (BigInt(whole) === maximum && /[1-9]/.test(fraction))) {
      return { error: 'badQuantity', field: 'amount' }
    }
    payload.consumption = { amount: value, unit }
  }
  const body = JSON.stringify(payload)
  if (new TextEncoder().encode(body).length > maxBody) return { error: 'largeRequest', field: 'text' }
  return { body }
}

export function textAnalysisError(status, code) {
  if (status === 413) return 'largeRequest'
  if (code === 'ANALYSIS_RESULT_TOO_LARGE') return 'largeResult'
  if ([400, 415, 422].includes(status)) return 'invalidRequest'
  if (status === 429) return 'busy'
  if (status === 504) return 'timeout'
  if (status === 502 || status === 503) return 'unavailable'
  return 'sendError'
}

export function safeEvidenceUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

// Each mounted screen owns a session. A cancelled or replaced request cannot publish a result.
export function createTextAnalysisSession(send = fetch) {
  let active = null
  return {
    get busy() { return active !== null },
    cancel() {
      const controller = active
      active = null
      controller?.abort()
    },
    async submit(body, locale) {
      if (active) return null
      const controller = new AbortController()
      active = controller
      try {
        const response = await send(apiUrl('/api/food/text-analysis'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept-Language': locale },
          body,
          signal: controller.signal,
          cache: 'no-store',
        })
        const envelope = await response.json().catch(() => null)
        if (active !== controller) return null
        if (!response.ok) {
          return { type: 'error', message: textAnalysisError(response.status, envelope?.error?.code) }
        }
        const data = envelope?.data
        if (data?.schema_version !== 1 || data.source !== 'manual' || !statuses.has(data.status)
          || !['ingredients', 'allergens', 'nutrition', 'whole_packet'].every(key => statuses.has(data[key]?.status))
          || (data.consumption !== null && !statuses.has(data.consumption?.status))) {
          return { type: 'error', message: 'unexpected' }
        }
        return { type: 'result', data }
      } catch {
        return active === controller ? { type: 'error', message: 'sendError' } : null
      } finally {
        if (active === controller) active = null
      }
    },
  }
}
