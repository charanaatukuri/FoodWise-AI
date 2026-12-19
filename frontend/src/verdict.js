import { names, nutrientLevels, summaryLine } from './chooseWisely.js'
import { dailyLimitShares } from './dailyLimits.js'
import { daysLeft, isEndDate, localToday, longDate } from './labelFacts.js'
import { matchAllergies } from './personalCheck.js'

// One answer to "Is this food harmful to eat?", based only on what the label prints.
// Levels, shares, dates and allergy matches come from the helpers that the panels below it use.

export const verdicts = ['do_not_eat', 'too_much_in_one_packet', 'occasionally', 'cannot_tell', 'normal_amounts']

const items = value => Array.isArray(value) ? value : []
const limitNames = { salt: 'wiseSalt', added_sugars: 'added_sugars' }
const shareNames = shares => shares.map(({ nutrient, totalSugars }) => totalSugars ? 'wiseSugar' : limitNames[nutrient] ?? nutrient)

// The one exact printed value of a package measure, or null.
function measure(result, name) {
  const amounts = items(result.nutrition?.data?.package_measures).filter(item => item.name === name).map(item => item.amount)
  const usable = amounts.length > 0
    && amounts.every(amount => amount?.status === 'number' && !amount.qualifier && Number(amount.normalized_value) > 0)
  const values = new Set(amounts.map(amount => `${Number(amount?.normalized_value)} ${amount?.normalized_unit}`))
  return usable && values.size === 1 ? { value: Number(amounts[0].normalized_value), unit: amounts[0].normalized_unit } : null
}

// How many servings the packet holds. A packet that does not say counts as one serving, which is the stricter reading.
export function servingsIn(result) {
  const size = measure(result, 'serving_size')
  const net = measure(result, 'net_quantity')
  const fromSize = size && net && size.unit === net.unit ? net.value / size.value : null
  if (fromSize !== null && fromSize <= 1) return 1
  return measure(result, 'servings_per_packet')?.value ?? fromSize ?? 1
}

// 500 g or 500 mL is FoodWise's own cut-off, not an FSSAI figure. It keeps packs such as a 1 kg bag of sugar,
// which print no servings, from being read as one serving.
const largePackSize = 500

// 750 mL is FoodWise's own cut-off too, not an FSSAI figure. One person may finish a sugary drink of this size.
const oneDrinkSize = 750

const printsServings = result => items(result.nutrition?.data?.package_measures).some(item => item.name === 'servings_per_packet')

// Only sugar over its limit counts, so a small bottle of oil stays under the other rules.
function isOneSugaryDrink(result, packetOver) {
  const net = measure(result, 'net_quantity')
  return net?.unit === 'mL' && net.value <= oneDrinkSize && !printsServings(result)
    && packetOver.some(({ nutrient }) => nutrient === 'added_sugars')
}

// A serving size that fills the packet still means one serving.
function isLargePack(result) {
  const size = measure(result, 'serving_size')
  const net = measure(result, 'net_quantity')
  const oneServing = size && net && size.unit === net.unit && net.value <= size.value
  return !oneServing && ['g', 'mL'].includes(net?.unit) && net.value >= largePackSize && !printsServings(result)
}

// FoodWise's own rule, stricter than the UK guide behind "Choose wisely", which rates Medium sugar below High.
// Anything judged per 100 mL with Medium or High sugar is at least amber, because drinks are easy to have too much of.
const isSugaryDrink = (basis, levels) => basis === 'per_100_ml'
  && levels.some(({ nutrient, level }) => nutrient === 'sugars' && ['medium', 'high'].includes(level))

// What one serving holds, in the shape of the packet totals. Printed values come before a share of the packet.
function servingRows(result, packet, servings) {
  const printed = items(result.nutrition?.data?.values).filter(row => row.kind === 'nutrient' && row.basis === 'per_serving')
  const row = (nutrient, value, unit, conflicted = false) => ({ nutrient, status: 'value', value, unit, conflicted })
  const exact = printed.filter(({ amount }) => amount?.status === 'number' && !amount.qualifier)
  const rows = [...new Set(exact.map(({ nutrient }) => nutrient))].map(nutrient => {
    const amounts = exact.filter(item => item.nutrient === nutrient).map(({ amount }) => amount)
    const different = new Set(amounts.map(amount => Number(amount.normalized_value))).size > 1
    return row(nutrient, amounts[0].normalized_value, amounts[0].normalized_unit, different)
  })
  if (servings <= 1) return rows
  const missing = packet.filter(item => item.status === 'value' && !item.conflicted
    && !printed.some(({ nutrient }) => nutrient === item.nutrient))
  return [...rows, ...missing.map(item => row(item.nutrient, String(Number(item.value) / servings), item.unit))]
}

const over = shares => shares.filter(({ band }) => band === 'over')

// The strongest evidence for each saved allergen. An ingredient that only may hold it never counts as listed.
function allergyReasons(result, matches) {
  const listed = allergen => items(result.allergens?.data?.ingredient_evidence)
    .some(row => row.kind === 'ingredient_derived' && items(row.candidates).some(candidate => candidate.allergen === allergen))
  const evidence = ({ level, allergen }) => level === 'contains' ? 'contains' : listed(allergen) ? 'ingredients' : 'may'
  return ['contains', 'ingredients', 'may'].map(key => ({ key, panel: 'for-you',
    names: matches.filter(match => evidence(match) === key).map(({ allergen }) => allergen) }))
    .filter(reason => reason.names.length)
}

/**
 * Returns { verdict, reasons }. Each of the one to three reasons is { key, panel, names?, date? }:
 * key is a string in textAnalysisLocales.js without reason_, panel is the part of the page that explains it
 * ('for-you', 'dates', 'wise' or 'limit'), and names are the keys of what the text lists.
 */
export function verdictFor(result, savedAllergies = [], today = localToday()) {
  const label = result ?? {}
  const nutrition = label.nutrition?.data
  const packet = items(label.whole_packet?.data?.nutrients)
  const printed = items(nutrition?.values).filter(row => row.kind === 'nutrient')
  const { levels, basis } = nutrientLevels(printed, packet, nutrition?.per_100, nutrition?.warnings)
  const { shares } = dailyLimitShares(packet)
  // The limit panel is hidden when the packet has no totals at all.
  const limitPanel = shares.some(({ status }) => status !== 'missing') ? 'limit' : 'wise'

  // The last day itself has not passed. An unreadable date has no days left to count.
  const passed = items(nutrition?.printed_dates).filter(item => isEndDate(item.kind) && (daysLeft(item.date, today) ?? 0) < 0)
    .map(item => ({ key: item.kind, panel: 'dates', date: item.date }))
  const expired = passed.find(({ key }) => key !== 'best_before')
  // Best before is about quality, so it never makes the verdict red on its own.
  const stale = passed.find(({ key }) => key === 'best_before')
  // With no saved allergies there is nothing to check. A check that did not finish only rules out the green answer.
  const allergy = matchAllergies(label, savedAllergies)
  const unchecked = !['noChoice', 'noMatch', 'match'].includes(allergy.status) && { key: 'allergyUnchecked', panel: 'for-you' }
  // Notes keep their place among the three reasons, so a long list never hides them.
  const answer = (verdict, reasons) => {
    const notes = (verdict === 'do_not_eat' ? [] : [unchecked, stale]).filter(Boolean)
    return { verdict, reasons: [...reasons.slice(0, 3 - notes.length), ...notes, verdict === 'do_not_eat' && stale].filter(Boolean).slice(0, 3) }
  }

  const never = [...allergyReasons(label, allergy.matches), expired].filter(Boolean)
  if (never.length) return answer('do_not_eat', never)

  const servings = servingsIn(label)
  const large = isLargePack(label)
  const packetOver = over(shares)
  if (packetOver.length && ((servings <= 1 && !large) || isOneSugaryDrink(label, packetOver))) {
    return answer('too_much_in_one_packet', [{ key: 'packetOver', panel: limitPanel, names: shareNames(packetOver) }])
  }
  const servingOver = over(dailyLimitShares(servingRows(label, packet, servings)).shares)
  if (servingOver.length) {
    return answer('too_much_in_one_packet', [{ key: 'servingOver', panel: limitPanel, names: shareNames(servingOver) }])
  }

  const line = summaryLine(levels)
  const high = line.key === 'wiseHighLine' ? line.nutrients : []
  const half = shares.filter(({ band }) => band === 'half')
  const often = [
    isSugaryDrink(basis, levels) && { key: 'sugaryDrink', panel: 'wise' },
    packetOver.length && { key: large ? 'largePack' : 'manyServings', panel: limitPanel, names: shareNames(packetOver) },
    high.length && { key: 'high', panel: 'wise', names: high.map(nutrient => names[nutrient]) },
    half.length && { key: 'half', panel: limitPanel, names: shareNames(half) },
  ].filter(Boolean)
  if (often.length) return answer('occasionally', often)

  const unclear = levels.filter(({ nutrient, level }) => ['sugars', 'salt'].includes(nutrient) && ['missing', 'unclear'].includes(level))
  const unknown = [
    unclear.length && { key: 'unclear', panel: 'wise', names: unclear.map(({ nutrient }) => names[nutrient]) },
    !shares.some(({ status }) => status === 'ok') && { key: 'noShare', panel: limitPanel },
  ].filter(Boolean)
  if (unknown.length || unchecked || stale) return answer('cannot_tell', unknown)
  return answer('normal_amounts', [{ key: 'notHigh', panel: 'wise' }])
}

// text reads a key of textAnalysisLocales.js, so the screen and voice say the same words.
export function reasonText({ key, names: keys = [], date }, text, lang) {
  const list = new Intl.ListFormat(lang === 'en' ? 'en-GB' : lang, { type: 'conjunction' })
    .format(keys.map(name => text(name).toLocaleLowerCase(lang)))
  return text(`reason_${key}`, { list, date: date && longDate(date, lang) })
}
