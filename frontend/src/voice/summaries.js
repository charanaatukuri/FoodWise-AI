import { everydayAmounts, dailySaltLimit, names, nutrientLevels, summaryLine } from '../chooseWisely.js'
import { countIngredients, countKey, declaredAllergens, familiarAmount, isEndDate, longDate } from '../labelFacts.js'
import { allergyChoices, matchAllergies } from '../personalCheck.js'

// Turns an analysis result into short spoken text. Every number, level and match comes from the helpers
// that the screen uses, and the words come from the same strings. Nothing here says that a food is safe.
// t reads every string. Each function returns one string.

const items = value => Array.isArray(value) ? value : []
const rated = ['high', 'medium', 'low']
const bases = ['per_100_g', 'per_100_ml', 'per_serving', 'per_packet']
const join = (names, lang, type = 'conjunction') => new Intl.ListFormat(lang === 'en' ? 'en-GB' : lang, { type }).format(names)
const sentences = parts => parts.filter(Boolean).join(' ')
const stop = text => /[.!?।]$/.test(text) ? text : `${text}.`

function facts(result) {
  const nutrition = result.nutrition?.data
  const printed = items(nutrition?.values).filter(row => row.kind === 'nutrient')
  const packet = items(result.whole_packet?.data?.nutrients)
  return { printed, packet, ...nutrientLevels(printed, packet, nutrition?.per_100, nutrition?.warnings) }
}

// Daily limits. Salt is the only one so far. The "How much is too much?" panel replaces this function.
export const hasLimit = result => everydayAmounts(facts(result).packet).salt !== null
function limitLine(result, t) {
  const { salt } = everydayAmounts(facts(result).packet)
  return salt && t('text.wiseSaltTotal', { ...salt, limit: dailySaltLimit })
}

function teaspoonLine(result, t) {
  const { sugar } = everydayAmounts(facts(result).packet)
  return sugar && (sugar.underHalf ? t('text.wiseUnderTeaspoon') : t('text.wiseTeaspoons', { count: sugar.teaspoons }))
}

const nutrientName = (nutrient, t) => t(`text.${names[nutrient] ?? nutrient}`)
const allergenNames = (keys, t, lang) => join(keys.map(key => t(`text.${key}`).toLocaleLowerCase(lang)), lang)

const matchText = { contains: 'ui.forYouContains', labelMay: 'ui.forYouLabelMay', ingredients: 'ui.forYouIngredients' }
// One sentence for each kind of evidence, strongest first.
function matchLines(matches, t, lang, levels = Object.keys(matchText)) {
  return levels.map(level => {
    const found = matches.filter(match => match.level === level).map(match => match.allergen)
    return found.length > 0 && t(matchText[level], { allergen: allergenNames(found, t, lang) })
  })
}

function labelAllergens(result, t, lang) {
  const declared = declaredAllergens(result)
  const may = matchLines(matchAllergies(result, allergyChoices).matches, t, lang, ['labelMay'])
  return [declared.length ? t('voice.declared', { list: allergenNames(declared, t, lang) }) : !may.some(Boolean) && t('text.declaredNone'), ...may]
}

const endDates = result => items(result.nutrition?.data?.printed_dates).filter(item => isEndDate(item.kind))
function dateLine(item, t, lang) {
  const date = longDate(item.date, lang)
  return t('voice.dateLine', { name: t(`text.date_${item.kind}`), date: date ?? t('text.notReadable') })
}

export function resultSummary(result, allergies, t, lang) {
  const { levels } = facts(result)
  const line = summaryLine(levels)
  const unclear = levels.filter(({ level }) => !rated.includes(level)).map(({ nutrient }) => nutrientName(nutrient, t).toLocaleLowerCase(lang))
  const [end] = endDates(result)
  return sentences([
    // What the user must avoid comes first.
    ...matchLines(matchAllergies(result, allergies).matches, t, lang),
    t(`text.${line.key}`, { list: join(line.nutrients.map(nutrient => nutrientName(nutrient, t).toLocaleLowerCase(lang)), lang) }),
    levels.some(({ check }) => check) && t('text.wiseCheckNumbers'),
    unclear.length > 0 && t('voice.unclear', { list: join(unclear, lang) }),
    limitLine(result, t),
    ...labelAllergens(result, t, lang),
    end ? dateLine(end, t, lang) : t('voice.noDate'),
  ])
}

export function resultDetails(result, t, lang) {
  const { levels, basis } = facts(result)
  const counts = countIngredients(result.ingredients?.data?.ingredients)
  return sentences([
    stop(t(`text.${basis}`)),
    ...levels.map(({ nutrient, level }) => t('voice.line', { name: nutrientName(nutrient, t), value: t(`text.wise_${level}`) })),
    teaspoonLine(result, t),
    t('voice.line', { name: t('text.overviewIngredients'), value: counts.total ? t(`text.${countKey(counts)}`, counts) : t('text.notFound') }),
    ...matchLines(matchAllergies(result, allergyChoices).matches, t, lang, ['ingredients']),
    t('text.importantText'),
  ])
}

const rounded = number => Number(number.toFixed(Math.abs(number) < 0.1 ? 2 : 1))
const measured = (value, unit, t) => `${value} ${t(`text.${unit}`, { defaultValue: unit })}`
function familiar(nutrient, value, unit, t) {
  const shown = familiarAmount(nutrient, value, unit) ?? { value, unit }
  return measured(rounded(Number(shown.value)), shown.unit, t)
}

function packetAmount(row, t) {
  const amount = value => familiar(row.nutrient, value, row.unit, t)
  if (row.status === 'value') return amount(row.value)
  const { lower, upper } = row
  if (lower && upper) return t('voice.between', { low: amount(lower.value), high: amount(upper.value) })
  if (upper) return t('voice.atMost', { amount: amount(upper.value) })
  return lower && t('voice.atLeast', { amount: amount(lower.value) })
}

const qualified = { '<': 'atMost', '<=': 'atMost', '≤': 'atMost', '>': 'atLeast', '>=': 'atLeast', '≥': 'atLeast' }
// The printed value of one basis. Two different values for the same thing are never chosen between.
function printedLine(rows, t, lang) {
  for (const basis of bases) {
    const found = rows.filter(row => row.basis === basis && row.amount?.status === 'number' && row.amount.original_value && row.amount.original_unit)
    if (!found.length) continue
    const [{ amount, nutrient }] = found
    if (new Set(found.map(row => `${row.amount.qualifier ?? ''}${Number(row.amount.normalized_value)}`)).size > 1) return null
    const value = measured(amount.original_value, amount.original_unit, t)
    return t('voice.printed', { name: t(`text.${nutrient}`), basis: t(`text.${basis}`).toLocaleLowerCase(lang),
      amount: qualified[amount.qualifier] ? t(`voice.${qualified[amount.qualifier]}`, { amount: value }) : value })
  }
  return null
}

function nutrientAnswer(result, nutrient, t, lang) {
  const { printed, packet, levels, basis } = facts(result)
  // Labels print sodium more often than salt.
  const keys = nutrient === 'salt' ? ['sodium', 'salt'] : [nutrient]
  const rows = keys.flatMap(key => packet.filter(row => row.nutrient === key))
  const total = rows.some(row => row.conflicted) ? null : rows.find(row => ['value', 'bounded'].includes(row.status))
  const amount = total && packetAmount(total, t)
  const found = levels.find(item => item.nutrient === nutrient)
  const level = found && rated.includes(found.level) && t('voice.level', { name: nutrientName(nutrient, t),
    level: t(`text.wise_${found.level}`).toLocaleLowerCase(lang), basis: t(`text.${basis}`).toLocaleLowerCase(lang) })
  const lines = [
    (nutrient === 'salt' && limitLine(result, t))
      || (amount && t('voice.packetTotal', { name: t(`text.${total.nutrient}`), amount }))
      || printedLine(keys.map(key => printed.filter(row => row.nutrient === key)).find(list => list.length) ?? [], t, lang),
    nutrient === 'sugars' && teaspoonLine(result, t),
    level,
    found?.check && t('text.wiseCheckNumbers'),
  ].filter(Boolean)
  return lines.length ? lines.join(' ') : t('voice.notClear', { name: nutrientName(nutrient, t) })
}

export const nutrientAnswers = (result, nutrients, t, lang) =>
  nutrients.map(nutrient => nutrientAnswer(result, nutrient, t, lang)).join(' ')

export const tooMuch = (result, t) => sentences([limitLine(result, t) ?? t('voice.saltUnknown'), t('voice.onlySalt')])

// asked holds allergen keys that the user named. Without them the answer lists what the label declares.
export function allergenAnswer(result, asked, t, lang) {
  if (!asked) return sentences([...labelAllergens(result, t, lang),
    ...matchLines(matchAllergies(result, allergyChoices).matches, t, lang, ['ingredients']), t('text.allergenNotice')])
  const { status, matches } = matchAllergies(result, asked)
  const found = new Set(matches.flatMap(match => match.chosen))
  const rest = asked.filter(key => !found.has(key))
  const none = {
    uncertain: 'ui.forYouUncertain', unclearNames: 'ui.forYouUnclear', notChecked: 'voice.askedNotChecked',
  }[status]
  return sentences([
    ...matchLines(matches, t, lang),
    rest.length > 0 && t(none ?? 'voice.askedNoMatch', { list: join(rest.map(key => t(`text.${key}`).toLocaleLowerCase(lang)), lang, 'disjunction') }),
    t('text.allergenNotice'),
  ])
}

export function dateAnswer(result, t, lang) {
  const dates = endDates(result)
  if (!dates.length) return t('voice.noDate')
  return sentences([
    ...dates.flatMap(item => [
      dateLine(item, t, lang),
      item.status === 'calculated' && t('text.dateCalculated'),
      item.order_assumed && t('text.dateOrder'),
      item.precision === 'month' && t('text.dateMonthOnly'),
    ]),
    t('text.datesNotice'),
  ])
}
