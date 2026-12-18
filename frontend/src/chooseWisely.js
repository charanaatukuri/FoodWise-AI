import { numberWarnings } from './labelFacts.js'

// Every limit behind the "Choose wisely" panel lives in this file, with its source.

// UK Department of Health and Food Standards Agency, "Guide to creating a front of pack (FoP)
// nutrition label for pre-packed products sold through retail outlets", updated November 2016.
// https://assets.publishing.service.gov.uk/media/5a80cd03ed915d74e33fc7c5/FoP_Nutrition_labelling_UK_guidance.pdf
// All values are grams. Up to and including `low` is Low. Above `high` is High. Between them is Medium.
// The guide also has limits for large portions. FoodWise does not apply them.
export const thresholds = {
  // Table 2: 100 g of food.
  per_100_g: {
    sugars: { low: 5, high: 22.5 },
    salt: { low: 0.3, high: 1.5 },
    fat: { low: 3, high: 17.5 },
    saturated_fat: { low: 1.5, high: 5 },
  },
  // Table 3: 100 mL of a drink. A label printed per 100 mL is judged as a drink.
  per_100_ml: {
    sugars: { low: 2.5, high: 11.25 },
    salt: { low: 0.3, high: 0.75 },
    fat: { low: 1.5, high: 8.75 },
    saturated_fat: { low: 0.75, high: 2.5 },
  },
}

// The same UK guide defines salt as sodium multiplied by 2.5.
export const saltPerSodium = 2.5

// World Health Organization, "Sodium reduction" fact sheet: adults should have less than 5 g of salt a day.
// https://www.who.int/news-room/fact-sheets/detail/sodium-reduction
export const dailySaltLimit = 5

// A household approximation chosen for FoodWise, not a UK or WHO figure.
export const sugarPerTeaspoon = 4

const nutrients = ['sugars', 'salt', 'fat', 'saturated_fat']
// Keys of the everyday names in textAnalysisLocales.js.
export const names = { sugars: 'wiseSugar', salt: 'wiseSalt', fat: 'fat', saturated_fat: 'saturated_fat' }
// Printed sodium comes first. A printed salt row is used only when sodium is missing.
const printedNames = nutrient => nutrient === 'salt' ? ['sodium', 'salt'] : [nutrient]

// Rounding removes floating-point noise, so a value exactly on a limit stays on it.
export const sodiumToSalt = grams => Number((grams * saltPerSodium).toFixed(9))

export function levelFor(nutrient, grams, basis = 'per_100_g') {
  const { low, high } = thresholds[basis][nutrient]
  return grams <= low ? 'low' : grams > high ? 'high' : 'medium'
}

function gramsOf(name, value, unit) {
  const grams = typeof value === 'string' && value.trim() && unit === 'g' ? Number(value) : NaN
  if (!Number.isFinite(grams) || grams < 0) return null
  return name === 'sodium' ? sodiumToSalt(grams) : grams
}

function amountLevel(nutrient, amount, grams, basis) {
  // More than 100 g in 100 g is a misread number.
  if (grams === null || (basis === 'per_100_g' && grams > 100)) return 'unclear'
  const { low, high } = thresholds[basis][nutrient]
  // "Less than" and "more than" values count only when every possible amount has the same level.
  switch (amount.qualifier ?? '') {
    case '': return levelFor(nutrient, grams, basis)
    case '<': case '<=': case '≤': return grams <= low ? 'low' : 'unclear'
    case '>': return grams >= high ? 'high' : 'unclear'
    case '>=': case '≥': return grams > high ? 'high' : 'unclear'
    default: return 'unclear'
  }
}

// The service scales per-serving values to 100 g or 100 mL when the serving weight is printed.
function derivedRows(per100) {
  return (Array.isArray(per100?.values) ? per100.values : []).map(item => ({
    nutrient: item.source.nutrient, basis: per100.basis,
    amount: {
      status: 'number', normalized_value: item.value, normalized_unit: item.unit, qualifier: item.qualifier,
      lower: item.lower, upper: item.upper, span: item.source.amount?.span,
    },
  }))
}

function nutrientLevel(nutrient, printed, packet, basis, warnings) {
  const found = row => row.amount && row.amount.status !== 'missing'
  const name = printedNames(nutrient).find(key => printed.some(row => row.nutrient === key && found(row)))
  const rows = printed.filter(row => row.nutrient === name && found(row))
  const without = level => ({ nutrient, level, grams: null, qualifier: null, range: null, check: false })
  if (!rows.length) return without('missing')
  const amounts = rows.filter(row => row.basis === basis).map(row => row.amount)
  const distinct = new Set(amounts.map(amount => `${amount.qualifier ?? ''}${Number(amount.normalized_value)}`))
  if (distinct.size !== 1 || packet.some(row => row.nutrient === name && row.conflicted)) return without('unclear')
  const [amount] = amounts
  const grams = amount.status === 'number' ? gramsOf(name, amount.normalized_value, amount.normalized_unit) : null
  const level = amountLevel(nutrient, amount, grams, basis)
  const range = amount.upper === undefined || grams === null ? null
    : [amount.lower, amount.upper].map(value => gramsOf(name, value, amount.normalized_unit))
  // "0 g" in a small serving can hide a larger amount per 100 g, so Low must hold for the whole range.
  if (level === 'unclear' || (level === 'low' && range && levelFor(nutrient, range[1], basis) !== 'low')) return without('unclear')
  // The rating stays as it is. `check` only says that its number may have been misread.
  const check = numberWarnings([{ amount }], warnings).length > 0
  return { nutrient, level, grams, qualifier: amount.qualifier || null, range, check }
}

// Levels are high, medium, low, missing (nothing found) or unclear (found, but it cannot be judged).
// Grams are null when there is no level.
// Printed values per 100 always win. `calculated` says the values were worked out from one serving.
export function nutrientLevels(printed, packet, per100 = null, warnings = []) {
  const has = basis => printed.some(row => row.basis === basis && row.amount?.status === 'number'
    && nutrients.some(nutrient => printedNames(nutrient).includes(row.nutrient)))
  const derived = has('per_100_g') || has('per_100_ml') ? [] : derivedRows(per100)
  const calculated = derived.some(row => nutrients.some(nutrient => printedNames(nutrient).includes(row.nutrient)))
  const basis = calculated ? per100.basis : !has('per_100_g') && has('per_100_ml') ? 'per_100_ml' : 'per_100_g'
  const rows = calculated ? [...printed, ...derived] : printed
  return { basis, calculated, levels: nutrients.map(nutrient => nutrientLevel(nutrient, rows, packet, basis, warnings)) }
}

// One message and the nutrients it names. Missing values never count as low.
export function summaryLine(levels) {
  const named = level => levels.filter(item => item.level === level).map(item => item.nutrient)
  if (named('high').length) return { key: 'wiseHighLine', nutrients: named('high') }
  if (named('missing').length + named('unclear').length) return { key: 'wiseUnknownLine', nutrients: [] }
  if (named('medium').length) return { key: 'wiseMediumLine', nutrients: named('medium') }
  return { key: 'wiseLowLine', nutrients: named('low') }
}

function packetGrams(nutrient, packet) {
  const known = row => row.status !== 'unknown' || row.conflicted
  const row = printedNames(nutrient).map(name => packet.find(item => item.nutrient === name && known(item))).find(Boolean)
  return row?.status === 'value' && !row.conflicted ? gramsOf(row.nutrient, row.value, row.unit) : null
}

// Each amount is null unless the packet has one exact, undisputed total.
export function everydayAmounts(packet) {
  const sugar = packetGrams('sugars', packet)
  const salt = packetGrams('salt', packet)
  return {
    sugar: sugar === null ? null : {
      teaspoons: Math.round(sugar / sugarPerTeaspoon),
      underHalf: sugar > 0 && sugar / sugarPerTeaspoon < 0.5,
    },
    salt: salt === null ? null : {
      grams: Number(salt.toFixed(salt < 0.1 ? 2 : 1)),
      percent: Math.round(salt / dailySaltLimit * 100),
    },
  }
}
