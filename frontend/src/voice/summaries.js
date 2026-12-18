import { everydayAmounts, names, nutrientLevels, summaryLine } from '../chooseWisely.js'
import { dailyLimitShares } from '../dailyLimits.js'
import { comparePackets, packetFacts } from '../comparePackets.js'
import { countIngredients, countKey, declaredAllergens, familiarAmount, isEndDate, longDate } from '../labelFacts.js'
import { allergyChoices, matchAllergies } from '../personalCheck.js'
import { reasonText, verdictFor } from '../verdict.js'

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

function limits(result) {
  return dailyLimitShares(facts(result).packet, result.consumption?.data?.nutrients)
}

// The share that answers a question about one nutrient. Total sugar never answers a question about added sugar.
const shareFor = (result, nutrient) => limits(result).shares.find(item => item.status === 'ok'
  && (item.from === nutrient || item.nutrient === (nutrient === 'sugars' ? 'added_sugars' : nutrient))
  && !(nutrient === 'added_sugars' && item.totalSugars))

// True when an answer names a daily limit, so the doctor note can follow the first one.
export const namesLimit = (result, nutrients) => nutrients
  ? nutrients.some(nutrient => shareFor(result, nutrient)) : limits(result).first !== null

const limitName = ({ nutrient, totalSugars }, t, lang) =>
  t(`text.${totalSugars ? 'wiseSugar' : names[nutrient] ?? nutrient}`).toLocaleLowerCase(lang)

// "2 and a half packets". Rounded down, as on the screen, so it never sounds like more than the limit.
function spokenPackets(packets, t) {
  const whole = Math.floor(packets)
  return packets < 10 && packets - whole >= 0.5 ? t(`voice.half${whole}`) : t('voice.packets', { count: whole })
}

// The nutrient that reaches its limit first.
function limitLine(result, t, lang) {
  const { first } = limits(result)
  if (!first) return null
  const name = limitName(first, t, lang)
  return first.band === 'over' ? t('text.limitLineOver', { name }) : t('voice.limitLine', { name, packets: spokenPackets(first.packets, t) })
}

const shareLine = (item, t, lang) => t('voice.share', { name: limitName(item, t, lang), percent: item.percent })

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

// The answer on top of the result, with its reasons.
export function verdictAnswer(result, allergies, t, lang) {
  const { verdict, reasons } = verdictFor(result, allergies)
  const text = (key, values) => t(`text.${key}`, values)
  return sentences([text(`verdict_${verdict}`), ...reasons.map(reason => reasonText(reason, text, lang))])
}

// rest leaves out the verdict, for a user who has just heard it.
export function resultSummary(result, allergies, t, lang, rest = false) {
  const { levels } = facts(result)
  const line = summaryLine(levels)
  const unclear = levels.filter(({ level }) => !rated.includes(level)).map(({ nutrient }) => nutrientName(nutrient, t).toLocaleLowerCase(lang))
  const [end] = endDates(result)
  return sentences([
    // The verdict names every saved allergy that was found, so what the user must avoid comes first.
    !rest && verdictAnswer(result, allergies, t, lang),
    // "Have it occasionally" must never follow "Do not eat this".
    verdictFor(result, allergies).verdict !== 'do_not_eat' && t(`text.${line.key}`, { list: join(line.nutrients.map(nutrient => nutrientName(nutrient, t).toLocaleLowerCase(lang)), lang) }),
    levels.some(({ check }) => check) && t('text.wiseCheckNumbers'),
    unclear.length > 0 && t('voice.unclear', { list: join(unclear, lang) }),
    limitLine(result, t, lang),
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
  const share = shareFor(result, nutrient)
  const lines = [
    (amount && t('voice.packetTotal', { name: t(`text.${total.nutrient}`), amount }))
      || printedLine(keys.map(key => printed.filter(row => row.nutrient === key)).find(list => list.length) ?? [], t, lang),
    nutrient === 'sugars' && teaspoonLine(result, t),
    share && shareLine(share, t, lang),
    share?.totalSugars && t('text.limitTotalSugars'),
    level,
    found?.check && t('text.wiseCheckNumbers'),
  ].filter(Boolean)
  return lines.length ? lines.join(' ') : t('voice.notClear', { name: nutrientName(nutrient, t) })
}

export const nutrientAnswers = (result, nutrients, t, lang) =>
  nutrients.map(nutrient => nutrientAnswer(result, nutrient, t, lang)).join(' ')

// The headline, then every nutrient, then what could not be compared.
export function tooMuch(result, t, lang) {
  const { shares, first } = limits(result)
  const known = shares.filter(item => item.status === 'ok')
  const unknown = shares.filter(item => item.status !== 'ok').map(item => limitName(item, t, lang))
  const eaten = first?.eatenPercent ?? null
  return sentences([
    limitLine(result, t, lang) ?? t('text.limitUnknownLine'),
    eaten !== null && t(first.eatenOver ? 'text.limitEatenOver' : 'text.limitEaten', { percent: eaten }),
    ...known.map(item => shareLine(item, t, lang)),
    known.some(item => item.totalSugars) && t('text.limitTotalSugars'),
    known.length > 0 && unknown.length > 0 && t('voice.unclear', { list: join(unknown, lang) }),
    known.length > 0 && t('text.limitOtherFood'),
  ])
}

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

// The same verdicts as the comparison table. It never names a better packet.
export function compareAnswer(first, second, t) {
  const verdicts = comparePackets(packetFacts(first), packetFacts(second))
  return sentences([
    ...verdicts.map(({ nutrient, lower }) => t(`text.${lower === 'unknown' ? 'compareUnknown' : lower === 'same' ? 'compareSame' : 'compareLower'}`,
      { nutrient: nutrientName(nutrient, t), number: lower })),
    verdicts.some(({ lower }) => lower === 'unknown') && t('text.compareWhy'),
    t('text.compareNote'),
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
