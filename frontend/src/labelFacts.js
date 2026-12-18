const endKinds = new Set(['expiry', 'use_by', 'best_before'])
const isoDate = /^(20\d{2})-(\d{2})-(\d{2})$/

// Calendar days are compared in UTC so a clock change never shifts the count.
function dayNumber(iso) {
  const match = isoDate.exec(iso ?? '')
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number)
  const value = new Date(Date.UTC(year, month - 1, day))
  return value.getUTCMonth() === month - 1 && value.getUTCDate() === day ? value.getTime() / 86400000 : null
}

// A month name removes any doubt about day and month order.
export function longDate(iso, locale = globalThis.document?.documentElement.lang || 'en') {
  const day = dayNumber(iso)
  return day === null ? null : new Intl.DateTimeFormat(`${locale}-IN`, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(day * 86400000))
}

export function declaredAllergens(result) {
  const statements = result.allergens?.data?.statements
  return [...new Set((Array.isArray(statements) ? statements : []).filter(statement => statement.kind === 'explicit')
    .flatMap(statement => statement.allergens ?? []))]
}

export const isEndDate = kind => endKinds.has(kind)

// The result with the end dates that the user checked against the packet. checked maps a place in printed_dates to a date.
export function withCheckedDates(result, checked) {
  const dates = result.nutrition?.data?.printed_dates
  if (!Array.isArray(dates) || !Object.keys(checked).length) return result
  const printed_dates = dates.map((item, index) => checked[index]
    ? { ...item, date: checked[index], status: 'read', precision: 'day', order_assumed: false } : item)
  return { ...result, nutrition: { ...result.nutrition, data: { ...result.nutrition.data, printed_dates } } }
}

export function localToday(now = new Date()) {
  const pad = value => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function daysLeft(iso, today = localToday()) {
  const end = dayNumber(iso)
  const start = dayNumber(today)
  return end === null || start === null ? null : end - start
}

export function countdown(kind, iso, today) {
  const days = daysLeft(iso, today)
  if (days === null) return null
  const quality = kind === 'best_before'
  if (days === 0) return { key: quality ? 'bestToday' : 'expiresToday', days: 0 }
  if (days < 0) return { key: quality ? 'bestPassed' : 'expired', days: -days }
  return { key: quality ? 'bestIn' : 'expiresIn', days }
}

const round = number => String(Math.round(number * 10) / 10)

// The service calculates in kJ and g. Indian labels usually print kcal and mg.
export function familiarAmount(nutrient, value, unit) {
  const number = Number(value)
  if (!Number.isFinite(number)) return null
  if (nutrient === 'energy' && unit === 'kJ') return { value: round(number / 4.184), unit: 'kcal' }
  if ((nutrient === 'sodium' || nutrient === 'cholesterol') && unit === 'g') {
    return { value: round(number * 1000), unit: 'mg' }
  }
  return null
}

export function flattenIngredients(nodes) {
  return (Array.isArray(nodes) ? nodes : []).flatMap(node => [node, ...flattenIngredients(node.children)])
}

export function countIngredients(nodes) {
  const all = flattenIngredients(nodes)
  const having = (...states) => all.filter(node => states.includes(node.status)).length
  const explained = having('confirmed')
  const recognised = having('recognised')
  // Guesses and unclear matches are never counted as recognised.
  const check = having('spelling', 'ambiguous', 'conflict')
  return { explained, recognised, check, unknown: all.length - explained - recognised - check, total: all.length }
}

export const countKey = ({ check }) => check ? 'overviewCountCheck' : 'overviewCount'

// Any name that is only a close spelling could hide an allergen.
export function hasUnclearNames(nodes) {
  return flattenIngredients(nodes).some(node => node.status === 'spelling')
}

const numberChecks = ['check_this_number', 'check_number_on_pack']

// Message keys for the printed values of one nutrition row. A warning belongs to the value at the same place in the text.
export function numberWarnings(rows, warnings) {
  const places = new Set(rows.map(row => row.amount?.span?.join()).filter(Boolean))
  return numberChecks.filter(code => (Array.isArray(warnings) ? warnings : [])
    .some(warning => warning.code === code && places.has(warning.span?.join())))
}

const coreNutrients = ['energy', 'protein', 'carbohydrates', 'sugars', 'fat', 'saturated_fat', 'fibre', 'sodium']
const printedBases = ['per_100_g', 'per_100_ml', 'per_serving', 'per_packet', 'unknown']

// Columns exist only for bases that the label or the calculation supports. A missing value stays missing.
export function nutritionTable(printed, packet) {
  const totals = packet.filter(row => row.status === 'value' && !row.conflicted)
  const columns = printedBases.filter(basis => printed.some(row => row.basis === basis)
    && !(basis === 'per_packet' && totals.length))
  if (totals.length) columns.push('packet')
  if (!columns.length) return null
  const extra = [...printed, ...totals].map(row => row.nutrient)
    .filter(nutrient => nutrient && !coreNutrients.includes(nutrient))
  return {
    columns,
    rows: [...coreNutrients, ...new Set(extra)].map(nutrient => ({
      nutrient,
      cells: columns.map(column => column === 'packet'
        ? { total: totals.find(row => row.nutrient === nutrient) ?? null }
        : { printed: printed.filter(row => row.nutrient === nutrient && row.basis === column).map(row => row.amount) }),
    })),
  }
}
