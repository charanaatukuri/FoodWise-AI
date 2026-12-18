import assert from 'node:assert/strict'
import { test } from 'node:test'
import i18n from 'i18next'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'
import { uiLocale } from '../src/uiLocales.js'
import { allergenAnswer, dateAnswer, nutrientAnswers, resultDetails, resultSummary, tooMuch } from '../src/voice/summaries.js'
import { voiceLocale } from '../src/voiceLocales.js'

const languages = ['en', 'te', 'hi']
const translate = Object.fromEntries(await Promise.all(languages.map(async lng => {
  const instance = i18n.createInstance()
  await instance.init({ lng, resources: { [lng]: { translation: { voice: voiceLocale(lng), ui: uiLocale(lng), text: textAnalysisLocale(lng) } } }, interpolation: { escapeValue: false } })
  return [lng, instance.t]
})))

const row = (nutrient, value, unit = 'g', extra = {}) => ({ nutrient, basis: 'per_100_g', kind: 'nutrient',
  amount: { status: 'number', normalized_value: value, normalized_unit: unit, original_value: value, original_unit: unit, qualifier: null, ...extra } })
const total = (nutrient, value, unit = 'g') => ({ nutrient, status: 'value', value, unit, conflicted: false })

const complete = {
  original_text: 'Ingredients: wheat flour, sugar, cashew. Contains wheat. May contain milk.',
  ingredients: { status: 'complete', data: { ingredients: [{ status: 'confirmed', name: 'wheat flour' }, { status: 'unknown', name: 'zzz' }] } },
  allergens: { status: 'complete', data: {
    statements: [{ kind: 'explicit', allergens: ['wheat'] }, { kind: 'precautionary', allergens: ['milk'] }],
    ingredient_evidence: [{ kind: 'ingredient_derived', candidates: [{ allergen: 'cashew' }] }],
  } },
  nutrition: { status: 'complete', data: {
    values: [row('sugars', '30'), row('sodium', '0.4'), row('fat', '2'), row('saturated_fat', '1'), row('energy', '2008', 'kJ')],
    printed_dates: [{ kind: 'best_before', date: '2027-03-05', status: 'printed', order_assumed: true }],
  } },
  whole_packet: { data: { nutrients: [total('sugars', '36'), total('sodium', '0.48'), total('energy', '2409.984', 'kJ')] } },
}
const unclear = {
  original_text: 'Sugar 4 g per serving',
  nutrition: { data: { values: [{ ...row('sugars', '4'), basis: 'per_serving' }, row('fat', '20')], printed_dates: [] } },
  whole_packet: { data: { nutrients: [{ nutrient: 'sugars', status: 'unknown', conflicted: true }] } },
  allergens: { status: 'complete', data: { statements: [], ingredient_evidence: [] } },
}
const empty = { original_text: '' }

test('a complete label is read as short facts from the screen', () => {
  const text = resultSummary(complete, [], translate.en, 'en')
  for (const part of ['High in sugar. Have it occasionally.', 'An adult reaches the daily limit for sugar with about 1 packet.', 'The label says it contains wheat.',
    'it may contain milk.', 'Best before: 5 March 2027.']) assert.ok(text.includes(part), `${part} in ${text}`)
  assert.doesNotMatch(text, /does not make this clear/)
})

test('a saved allergy is read first, and nothing after it suggests eating the food', () => {
  assert.match(resultSummary(complete, ['wheat'], translate.en, 'en'), /^Do not eat this\. It contains wheat, which you are allergic to\./)
  const nuts = resultSummary(complete, ['tree_nuts'], translate.en, 'en')
  assert.match(nuts, /^Do not eat this\. The ingredients list cashew, which you are allergic to\./)
  assert.doesNotMatch(nuts, /occasionally/)
})

test('values that cannot be judged are said to be unclear', () => {
  const text = resultSummary(unclear, [], translate.en, 'en')
  assert.match(text, /^Eating this often .* High in fat\./)
  assert.match(text, /The packet does not make this clear: sugar, salt and saturated fat\./)
  assert.match(text, /No allergen statement was found/)
  assert.match(text, /No end date was found/)
  const nothing = resultSummary(empty, [], translate.en, 'en')
  assert.match(nothing, /^We cannot tell from this label\..*There is not enough information/)
  assert.doesNotMatch(nothing, /Low in/)
})

test('a nutrient question gives the packet total, then the printed value, then says it is unclear', () => {
  const ask = (result, ...nutrients) => nutrientAnswers(result, nutrients, translate.en, 'en')
  assert.equal(ask(complete, 'sugars'), 'Sugars in the whole packet: about 36 g. This packet has about 9 teaspoons of sugar. One packet has 72% of the daily limit for sugar. '
    + 'Added sugar is not printed on the label, so this uses total sugar. That includes natural sugar, so the real share may be lower. Sugar is high, per 100 g.')
  assert.match(ask(complete, 'salt'), /^Sodium in the whole packet: about 480 mg\. One packet has 24% of the daily limit for salt\./)
  assert.equal(ask(complete, 'energy'), 'Energy in the whole packet: about 576 kcal. One packet has 29% of the daily limit for energy.')
  assert.equal(ask(unclear, 'sugars'), 'Sugars, per serving: 4 g.')
  assert.equal(ask(complete, 'trans_fat'), 'Trans fat: the packet does not make the amount clear.')
  assert.match(ask(complete, 'fat', 'energy'), /Fat, per 100 g: 2 g\. Fat is low, per 100 g\. Energy/)
})

test('different or limited values are never made exact', () => {
  const ask = values => nutrientAnswers({ nutrition: { data: { values } } }, ['trans_fat'], translate.en, 'en')
  assert.match(ask([row('trans_fat', '1'), row('trans_fat', '2')]), /does not make the amount clear/)
  assert.equal(ask([row('trans_fat', '0.5', 'g', { qualifier: '<' })]), 'Trans fat, per 100 g: 0.5 g or less.')
  const bounded = extra => nutrientAnswers({ whole_packet: { data: { nutrients: [{ nutrient: 'fat', status: 'bounded', unit: 'g', ...extra }] } } }, ['fat'], translate.en, 'en')
  assert.match(bounded({ upper: { value: '3', inclusive: true } }), /about 3 g or less/)
  assert.match(bounded({ lower: { value: '1' }, upper: { value: '3' } }), /about 1 g to 3 g/)
})

test('daily limits use the numbers of the panel for every nutrient', () => {
  const packet = (...nutrients) => ({ whole_packet: { data: { nutrients } } })
  const say = (result, language = 'en') => tooMuch(result, translate[language], language)
  const text = say(complete)
  for (const part of ['72% of the daily limit for sugar', '24% of the daily limit for salt', '29% of the daily limit for energy', 'includes natural sugar',
    'does not make this clear: saturated fat, trans fat and fat.', 'Everything else you eat that day']) assert.ok(text.includes(part), `${part} in ${text}`)
  assert.match(say(packet(total('fat', '25'))), /fat with about 2 and a half packets\./)
  assert.match(say(packet(total('fat', '25')), 'te'), /రెండున్నర ప్యాకెట్లు/)
  assert.match(say(packet(total('fat', '25')), 'hi'), /ढाई पैकेट/)
  assert.match(say(packet(total('fat', '23'))), /about 2 and a half packets/)
  assert.match(say(packet(total('fat', '30'))), /about 2 packets/)
  assert.match(say(packet(total('added_sugars', '60'))), /^One packet alone reaches an adult’s daily limit for added sugars\./)
  assert.match(say({ ...packet(total('fat', '20')), consumption: { data: { nutrients: [total('fat', '67')] } } }), /The amount you entered reaches the daily limit: 100%/)
  assert.match(say(empty), /^The packet does not give enough information/)
  assert.match(nutrientAnswers(complete, ['added_sugars'], translate.en, 'en'), /does not make the amount clear/)
})

test('allergen answers never say that a food is free of something', () => {
  const ask = (result, asked, language = 'en') => allergenAnswer(result, asked, translate[language], language)
  assert.match(ask(complete, ['wheat']), /^Contains wheat\./)
  assert.match(ask(complete, ['peanut', 'tree_nuts']), /^May contain cashew, .* I did not find peanuts on this label\. That does not mean/)
  assert.match(ask(complete, ['egg']), /does not mean the food is free of it/)
  assert.match(ask(empty, ['egg']), /did not finish/)
  for (const language of languages) for (const result of [complete, unclear, empty]) for (const asked of [undefined, ['egg']]) {
    assert.ok(ask(result, asked, language).endsWith(translate[language]('text.allergenNotice')))
  }
})

test('dates keep their warnings', () => {
  const text = dateAnswer(complete, translate.en, 'en')
  assert.match(text, /^Best before: 5 March 2027\. Read as day, then month\./)
  assert.match(text, /does not prove that food is safe/)
  assert.match(dateAnswer(empty, translate.en, 'en'), /^No end date was found/)
})

test('spoken text is complete and stays in its language', () => {
  for (const language of languages) for (const result of [complete, unclear, empty]) {
    const t = translate[language]
    const texts = [
      resultSummary(result, ['wheat', 'milk', 'tree_nuts'], t, language), resultDetails(result, t, language), tooMuch(result, t, language),
      nutrientAnswers(result, ['sugars', 'added_sugars', 'salt', 'fat', 'saturated_fat', 'trans_fat', 'energy'], t, language),
      allergenAnswer(result, undefined, t, language), allergenAnswer(result, ['wheat', 'egg'], t, language), dateAnswer(result, t, language),
    ]
    for (const text of texts) {
      assert.ok(text)
      assert.doesNotMatch(text, /{{|undefined|null|NaN|\b(?:text|voice|ui)\.\w/)
      // Units may stay in Latin letters.
      if (language !== 'en') assert.doesNotMatch(text.replace(/(?<=\d )(?:g|mg|mL|ml|kcal|kJ)(?![a-z])/gi, ''), /[a-z]/i)
    }
  }
})
