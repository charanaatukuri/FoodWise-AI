import { saltPerSodium } from './chooseWisely.js'

// Every limit behind the "How much is too much?" panel lives in this file, with its source.

// FSSAI, Food Safety and Standards (Labelling and Display) Regulations, 2020: labels give the per-serve
// % contribution to RDA "calculated on the basis of 2000 kcal energy, 67 g total fat, 22 g saturated fat,
// 2 g trans-fat, 50 g added sugar and 2000 mg of sodium (5 g salt)" for an average adult per day.
// https://www.fssai.gov.in/docs/food-law/regulations/Comp_Labelling_Display_Version_IX_04_12_2026.pdf
// The same figures are repeated in: https://www.fssai.gov.in/upload/media/FSSAI_NEws_RDA_17_02_2022.pdf
// Energy is stored in kJ because the service normalizes energy to kJ (1 kcal = 4.184 kJ).
export const kjPerKcal = 4.184
export const dailyLimits = {
  energy: { amount: 2000 * kjPerKcal, unit: 'kJ' },
  added_sugars: { amount: 50, unit: 'g' },
  salt: { amount: 5, unit: 'g' },
  fat: { amount: 67, unit: 'g' },
  saturated_fat: { amount: 22, unit: 'g' },
  trans_fat: { amount: 2, unit: 'g' },
}

// Display bands chosen for FoodWise, not FSSAI or WHO figures. They describe how much of one adult's
// daily limit a single packet uses. Nothing here predicts harm to a particular person.
export const bands = { over: 100, half: 50, notable: 20 }

export const limitNutrients = ['added_sugars', 'salt', 'saturated_fat', 'trans_fat', 'fat', 'energy']

// Added sugar is what FSSAI's 50 g refers to. Total sugars also count natural sugar (milk, fruit),
// so it is used only when added sugar is missing, and the result says so.
const sources = {
  added_sugars: ['added_sugars', 'sugars'],
  salt: ['sodium', 'salt'],
}
const namesFor = nutrient => sources[nutrient] ?? [nutrient]

export function bandFor(percent) {
  if (percent >= bands.over) return 'over'
  if (percent >= bands.half) return 'half'
  if (percent >= bands.notable) return 'notable'
  return 'small'
}

// One exact, undisputed total in the limit's unit, or null.
function exactAmount(nutrient, rows) {
  const known = row => row && (row.status !== 'unknown' || row.conflicted)
  const row = namesFor(nutrient).map(name => rows.find(item => item.nutrient === name && known(item))).find(Boolean)
  if (!row) return { amount: null, from: null, found: false }
  const value = typeof row.value === 'string' && row.value.trim() ? Number(row.value) : NaN
  const expected = dailyLimits[nutrient].unit
  if (row.status !== 'value' || row.conflicted || row.unit !== expected || !Number.isFinite(value) || value < 0) {
    return { amount: null, from: row.nutrient, found: true }
  }
  const amount = row.nutrient === 'sodium' ? value * saltPerSodium : value
  return { amount: Number(amount.toFixed(9)), from: row.nutrient, found: true }
}

const percentOf = (nutrient, amount) => amount / dailyLimits[nutrient].amount * 100

// Packets that add up to the daily limit, rounded down so the number never overstates what is safe to reach.
function packetsToLimit(nutrient, amount) {
  if (!amount) return null
  const packets = dailyLimits[nutrient].amount / amount
  return packets >= 10 ? Math.floor(packets) : Math.floor(packets * 10) / 10
}

/**
 * For each nutrient: how much of the adult daily limit one packet uses, how many packets reach the limit,
 * and, when the person entered an amount, how much of the limit that amount uses.
 * status is 'ok', 'missing' (not on the label) or 'unclear' (on the label but not exact enough to use).
 */
export function dailyLimitShares(packet = [], consumed = null) {
  const shares = limitNutrients.map(nutrient => {
    const { amount, from, found } = exactAmount(nutrient, packet)
    const base = { nutrient, from, totalSugars: from === 'sugars' }
    if (amount === null) return { ...base, status: found ? 'unclear' : 'missing' }
    const percent = percentOf(nutrient, amount)
    const eaten = consumed ? exactAmount(nutrient, consumed).amount : null
    return {
      ...base, status: 'ok', amount, percent: Math.round(percent), band: bandFor(percent),
      packets: packetsToLimit(nutrient, amount),
      eatenPercent: eaten === null ? null : Math.round(percentOf(nutrient, eaten)),
      eatenOver: eaten !== null && percentOf(nutrient, eaten) >= bands.over,
    }
  })
  // The headline is the nutrient that reaches its limit first.
  const ranked = shares.filter(item => item.status === 'ok' && item.amount > 0)
    .sort((left, right) => right.percent - left.percent)
  return { shares, first: ranked[0] ?? null }
}

export const kcal = kj => Math.round(kj / kjPerKcal)
