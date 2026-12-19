import assert from 'node:assert/strict'
import { test } from 'node:test'
import i18n from 'i18next'
import { nutrientLevels } from '../src/chooseWisely.js'
import { dailyLimitShares } from '../src/dailyLimits.js'
import { withCheckedDates } from '../src/labelFacts.js'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'
import { reasonText, servingsIn, verdictFor, verdicts } from '../src/verdict.js'

const today = '2026-12-19'
const value = (nutrient, number, basis = 'per_100_g', unit = 'g') => ({ nutrient, basis, kind: 'nutrient',
  amount: { status: 'number', normalized_value: number, normalized_unit: unit, qualifier: null } })
const total = (nutrient, number, unit = 'g') => ({ nutrient, status: 'value', value: number, unit, conflicted: false })
const measure = (name, number, unit) => ({ name, amount: { status: 'number', normalized_value: number, normalized_unit: unit, qualifier: null } })
const servings = number => measure('servings_per_packet', number, 'servings')
const end = (kind, date) => ({ kind, date, status: 'read' })

// 100 g of food with low or medium values, unless a test changes them.
function label({ sugars = '4', sodium = '0.1', per = [], packet, dates = [], measures = [], statements = [], evidence = [], ...rest } = {}) {
  const printed = [sugars && value('sugars', sugars), sodium && value('sodium', sodium), value('fat', '2'), value('saturated_fat', '1'), ...per].filter(Boolean)
  return {
    original_text: 'label', ingredients: { data: { ingredients: [{ status: 'confirmed', name: 'x' }] } },
    allergens: { status: 'complete', data: { statements, ingredient_evidence: evidence } },
    nutrition: { data: { values: printed, printed_dates: dates, package_measures: measures } },
    whole_packet: { data: { nutrients: packet ?? [sugars && total('sugars', '4'), sodium && total('sodium', '0.1')].filter(Boolean) } },
    ...rest,
  }
}
const ask = (result, allergies = []) => verdictFor(result, allergies, today)
const keys = ({ verdict, reasons }) => [verdict, ...reasons.map(({ key }) => key)]
const declares = (kind, ...allergens) => ({ kind, allergens })
const derived = (kind, allergen) => ({ kind, candidates: [{ allergen }] })

test('a label with nothing high is fine in normal amounts', () => {
  assert.deepEqual(keys(ask(label())), ['normal_amounts', 'notHigh'])
})

test('a passed expiry or use-by date says do not eat, and the last day does not', () => {
  for (const kind of ['expiry', 'use_by']) {
    assert.deepEqual(keys(ask(label({ dates: [end(kind, '2026-12-18')] }))), ['do_not_eat', kind])
    assert.equal(ask(label({ dates: [end(kind, today)] })).verdict, 'normal_amounts')
    assert.equal(ask(label({ dates: [end(kind, '2026-12-20')] })).verdict, 'normal_amounts')
  }
  // A packing date and an unreadable date say nothing about the end.
  assert.equal(ask(label({ dates: [{ kind: 'manufactured', date: '2026-01-01' }, end('expiry', null)] })).verdict, 'normal_amounts')
})

test('a passed best-before date keeps red and amber, and otherwise we cannot tell', () => {
  const dates = [end('best_before', '2026-12-18')]
  assert.deepEqual(keys(ask(label({ dates }))), ['cannot_tell', 'best_before'])
  assert.deepEqual(keys(ask(label({ dates, sugars: '30' }))), ['occasionally', 'high', 'best_before'])
  assert.deepEqual(keys(ask(label({ dates, packet: [total('sodium', '2.5')] }))), ['too_much_in_one_packet', 'packetOver', 'best_before'])
  assert.equal(ask(label({ dates: [end('best_before', today)] })).verdict, 'normal_amounts')
})

test('a saved allergen is red wherever the label has it, and the reason says where', () => {
  const contains = label({ statements: [declares('explicit', 'peanut')] })
  assert.deepEqual(ask(contains, ['peanut']), { verdict: 'do_not_eat', reasons: [{ key: 'contains', panel: 'for-you', names: ['peanut'] }] })
  assert.deepEqual(keys(ask(label({ evidence: [derived('ingredient_derived', 'peanut')] }), ['peanut'])), ['do_not_eat', 'ingredients'])
  assert.deepEqual(keys(ask(label({ statements: [declares('precautionary', 'peanut')] }), ['peanut'])), ['do_not_eat', 'may'])
  assert.deepEqual(keys(ask(label({ evidence: [derived('ambiguous', 'wheat')] }), ['wheat'])), ['do_not_eat', 'may'])
  // The ingredient list is stronger than "may contain".
  const both = label({ statements: [declares('precautionary', 'peanut')], evidence: [derived('ingredient_derived', 'peanut')] })
  assert.deepEqual(keys(ask(both, ['peanut'])), ['do_not_eat', 'ingredients'])
})

test('without saved allergies, allergens do not change the verdict', () => {
  const contains = label({ statements: [declares('explicit', 'peanut')] })
  assert.equal(ask(contains, []).verdict, 'normal_amounts')
  assert.equal(ask(contains, ['milk']).verdict, 'normal_amounts')
})

test('an allergy check that did not finish is never green', () => {
  for (const changes of [
    { allergens: { status: 'unavailable', data: null } },
    { original_text: 'Contains no milk', allergens: { status: 'complete', data: { statements: [declares('absence_claim', 'milk')], ingredient_evidence: [] } } },
    { ingredients: { data: { ingredients: [{ status: 'spelling', name: 'mlik' }] } } },
  ]) {
    assert.deepEqual(keys(ask(label(changes), ['milk'])), ['cannot_tell', 'allergyUnchecked'])
    assert.equal(ask(label(changes), []).verdict, 'normal_amounts')
  }
})

// A 150 mL mango drink as the service returns it after a barcode scan (Open Food Facts 8901764175022).
const mangoDrink = (sugars = '10.7', packetSugars = '16.05', { size = '150', dates = [], ...rest } = {}) => label({
  packet: [total('sugars', packetSugars), total('sodium', '0.03315'), total('fat', '0')],
  nutrition: { data: { printed_dates: dates, package_measures: [measure('net_quantity', size, 'mL')], values: [
    value('sugars', sugars, 'per_100_ml'), value('sodium', '0.0221', 'per_100_ml'), value('fat', '0', 'per_100_ml')] } },
  ...rest })
const unread = { allergens: { status: 'unavailable', data: null } }

test('a sugary drink without saved allergies never mentions the allergy check', () => {
  assert.deepEqual(keys(ask(mangoDrink('13', '19.5', unread), [])), ['occasionally', 'sugaryDrink', 'high'])
  assert.deepEqual(keys(ask(mangoDrink('34', '51', unread), [])), ['too_much_in_one_packet', 'packetOver'])
})

test('a failed allergy check keeps a sugary drink amber or red and adds a reason', () => {
  assert.deepEqual(keys(ask(mangoDrink('13', '19.5', unread), ['milk'])), ['occasionally', 'sugaryDrink', 'high', 'allergyUnchecked'])
  assert.deepEqual(keys(ask(mangoDrink('34', '51', unread), ['milk'])), ['too_much_in_one_packet', 'packetOver', 'allergyUnchecked'])
  // The allergy line and a passed date stay, however many other reasons there are.
  const crowded = mangoDrink('13', '520', { ...unread, size: '4000', dates: [end('best_before', '2026-12-18')] })
  assert.deepEqual(keys(ask(crowded, ['milk'])), ['occasionally', 'sugaryDrink', 'allergyUnchecked', 'best_before'])
})

test('a barcode product is judged by its own values per 100 mL and packet size', () => {
  const { levels, basis } = nutrientLevels(mangoDrink().nutrition.data.values, [])
  assert.deepEqual([basis, levels[0].level, levels[0].grams], ['per_100_ml', 'medium', 10.7])
  const [sugar] = dailyLimitShares(mangoDrink().whole_packet.data.nutrients).shares
  assert.deepEqual([sugar.status, sugar.percent], ['ok', 32])
  for (const allergies of [[], ['milk']]) assert.deepEqual(keys(ask(mangoDrink(), allergies)), ['occasionally', 'sugaryDrink'])
})

test('a drink with Medium or High sugar is at least amber', () => {
  assert.deepEqual(ask(mangoDrink()), { verdict: 'occasionally', reasons: [{ key: 'sugaryDrink', panel: 'wise' }] })
  assert.deepEqual(keys(ask(mangoDrink('2', '3'))), ['normal_amounts', 'notHigh'])
  // Up to and including 2.5 g per 100 mL is Low.
  assert.equal(ask(mangoDrink('2.5', '3.75')).verdict, 'normal_amounts')
  assert.equal(ask(mangoDrink('2.6', '3.9')).verdict, 'occasionally')
  // A 600 mL cola is over the daily limit, so it stays red.
  assert.deepEqual(keys(ask(mangoDrink('10.6', '63.6', { size: '600' }))), ['too_much_in_one_packet', 'packetOver'])
  // The same sugar in food is judged by the UK guide alone.
  assert.equal(ask(label({ sugars: '10.7' })).verdict, 'normal_amounts')
})

test('a single-serve chips packet over the salt limit is red', () => {
  const chips = { packet: [total('sodium', '2.5')] }
  for (const measures of [[servings('1')], [measure('serving_size', '100', 'g'), measure('net_quantity', '100', 'g')], []]) {
    assert.deepEqual(ask(label({ ...chips, measures })), { verdict: 'too_much_in_one_packet', reasons: [{ key: 'packetOver', panel: 'limit', names: ['wiseSalt'] }] })
  }
  // Exactly the limit counts.
  assert.equal(ask(label({ packet: [total('sodium', '2')] })).verdict, 'too_much_in_one_packet')
})

test('a 1 kg sugar pack is amber, with or without servings printed', () => {
  const sugar = { sugars: '100', packet: [total('sugars', '1000')] }
  const net = measure('net_quantity', '1000', 'g')
  assert.deepEqual(keys(ask(label({ ...sugar, measures: [net, servings('200')] }))), ['occasionally', 'manyServings', 'high'])
  assert.deepEqual(keys(ask(label({ ...sugar, measures: [net, measure('serving_size', '5', 'g')] }))), ['occasionally', 'largePack', 'high'])
  assert.deepEqual(keys(ask(label({ ...sugar, measures: [net] }))), ['occasionally', 'largePack', 'high'])
})

test('a large pack without servings printed is amber, and a small one over a limit stays red', () => {
  const net = (number, unit) => measure('net_quantity', number, unit)
  const oil = { per: [value('fat', '91', 'per_100_ml')], packet: [total('fat', '910')] }
  assert.equal(ask(label({ ...oil, measures: [net('1000', 'mL')] })).verdict, 'occasionally')
  assert.equal(ask(label({ ...oil, measures: [net('1000', 'mL')] })).reasons[0].key, 'largePack')
  const salty = { packet: [total('sodium', '2.5')] }
  assert.deepEqual(keys(ask(label({ ...salty, measures: [net('40', 'g')] }))), ['too_much_in_one_packet', 'packetOver'])
  // The cut-off itself counts as large.
  assert.deepEqual(keys(ask(label({ ...salty, measures: [net('500', 'g')] }))), ['occasionally', 'largePack'])
  assert.deepEqual(keys(ask(label({ ...salty, measures: [net('499', 'g')] }))), ['too_much_in_one_packet', 'packetOver'])
  // What the label says about servings comes first.
  assert.equal(ask(label({ ...salty, measures: [net('600', 'g'), servings('1')] })).verdict, 'too_much_in_one_packet')
  assert.equal(ask(label({ ...salty, measures: [net('600', 'mL'), measure('serving_size', '600', 'mL')] })).verdict, 'too_much_in_one_packet')
  assert.deepEqual(keys(ask(label({ ...salty, per: [value('sodium', '2.1', 'per_serving')], measures: [net('600', 'g')] }))), ['too_much_in_one_packet', 'servingOver'])
  const smallOil = label({ ...oil, packet: [total('fat', '455')], measures: [net('500', 'mL')] })
  assert.deepEqual(keys(ask(smallOil)).slice(0, 2), ['occasionally', 'largePack'])
  // Size alone never makes a pack amber.
  assert.equal(ask(label({ measures: [net('1000', 'g')] })).verdict, 'normal_amounts')
})

test('a sugary drink of up to 750 mL without servings printed is one serving', () => {
  const drink = (number, unit = 'mL', ...more) => label({ sugars: '10.6', packet: [total('sugars', '64')], measures: [measure('net_quantity', number, unit), ...more] })
  assert.deepEqual(ask(drink('600')), { verdict: 'too_much_in_one_packet', reasons: [{ key: 'packetOver', panel: 'limit', names: ['wiseSugar'] }] })
  assert.equal(ask(drink('750')).verdict, 'too_much_in_one_packet')
  assert.deepEqual(keys(ask(drink('751'))).slice(0, 2), ['occasionally', 'largePack'])
  assert.deepEqual(keys(ask(drink('600', 'g'))).slice(0, 2), ['occasionally', 'largePack'])
  assert.deepEqual(keys(ask(drink('600', 'mL', servings('3')))).slice(0, 2), ['occasionally', 'manyServings'])
  // A serving size alone does not print how many servings there are.
  assert.equal(ask(drink('600', 'mL', measure('serving_size', '200', 'mL'))).verdict, 'too_much_in_one_packet')
})

test('one serving over a limit is red in a pack of any size', () => {
  const measures = [servings('4')]
  assert.deepEqual(keys(ask(label({ packet: [total('sodium', '8')], measures }))), ['too_much_in_one_packet', 'servingOver'])
  assert.equal(ask(label({ packet: [total('sodium', '7.9')], measures })).verdict, 'occasionally')
  // The printed serving is enough when the packet has no total.
  const printed = label({ per: [value('trans_fat', '2.1', 'per_serving')], packet: [], measures })
  assert.deepEqual(ask(printed).reasons, [{ key: 'servingOver', panel: 'wise', names: ['trans_fat'] }])
  // A printed serving wins over a share of the packet.
  assert.equal(ask(label({ per: [value('sodium', '0.5', 'per_serving')], packet: [total('sodium', '8')], measures })).verdict, 'occasionally')
})

test('servings come from the label, and one is assumed when it does not say', () => {
  const count = (...measures) => servingsIn(label({ measures }))
  assert.equal(count(), 1)
  assert.equal(count(servings('4')), 4)
  assert.equal(count(measure('serving_size', '30', 'g'), measure('net_quantity', '120', 'g')), 4)
  assert.equal(count(measure('serving_size', '30', 'g')), 1)
  assert.equal(count(measure('serving_size', '30', 'mL'), measure('net_quantity', '120', 'g')), 1)
  assert.equal(count(servings('4'), servings('5')), 1)
  assert.equal(count(servings('4'), measure('serving_size', '100', 'g'), measure('net_quantity', '100', 'g')), 1)
})

test('a high level or half of a daily limit means only occasionally', () => {
  assert.deepEqual(ask(label({ sugars: '23' })), { verdict: 'occasionally', reasons: [{ key: 'high', panel: 'wise', names: ['wiseSugar'] }] })
  assert.deepEqual(ask(label({ packet: [total('sugars', '25')] })), { verdict: 'occasionally', reasons: [{ key: 'half', panel: 'limit', names: ['wiseSugar'] }] })
  assert.equal(ask(label({ packet: [total('sugars', '24.9')] })).verdict, 'normal_amounts')
})

test('missing sugar, salt or packet totals mean we cannot tell', () => {
  assert.deepEqual(ask(label({ sugars: null })), { verdict: 'cannot_tell', reasons: [{ key: 'unclear', panel: 'wise', names: ['wiseSugar'] }] })
  assert.deepEqual(keys(ask(label({ sodium: null }))), ['cannot_tell', 'unclear'])
  assert.deepEqual(keys(ask(label({ packet: [] }))), ['cannot_tell', 'noShare'])
  for (const empty of [{}, null, undefined, { nutrition: { data: null }, whole_packet: null }]) {
    assert.deepEqual(keys(ask(empty)), ['cannot_tell', 'unclear', 'noShare'])
  }
})

test('the first verdict that applies wins', () => {
  const expired = [end('expiry', '2020-01-01')]
  assert.equal(ask(label({ dates: expired, sugars: '60' })).verdict, 'do_not_eat')
  assert.equal(ask(label({ dates: expired, packet: [total('sodium', '9')] })).verdict, 'do_not_eat')
  assert.equal(ask({ nutrition: { data: { printed_dates: expired } } }).verdict, 'do_not_eat')
  assert.equal(ask(label({ sugars: null, packet: [total('sodium', '9')] })).verdict, 'too_much_in_one_packet')
  assert.equal(ask(label({ sodium: null, sugars: '40' })).verdict, 'occasionally')
})

test('there are one to three reasons, and allergies come first', () => {
  const everything = label({ sugars: '60', dates: [end('expiry', '2020-01-01'), end('best_before', '2020-01-01')],
    statements: [declares('explicit', 'milk'), declares('precautionary', 'soy')], evidence: [derived('ingredient_derived', 'peanut')] })
  assert.deepEqual(keys(ask(everything, ['milk', 'soy', 'peanut'])), ['do_not_eat', 'contains', 'ingredients', 'may'])
  assert.deepEqual(keys(ask(everything)), ['do_not_eat', 'expiry', 'best_before'])
})

test('a date that the user corrects changes the verdict', () => {
  const misread = label({ dates: [end('expiry', '2020-01-01')] })
  assert.equal(ask(withCheckedDates(misread, { 0: '2027-01-01' })).verdict, 'normal_amounts')
  assert.equal(ask(withCheckedDates(misread, {})).verdict, 'do_not_eat')
  assert.equal(misread.nutrition.data.printed_dates[0].date, '2020-01-01')
})

test('every verdict and reason is complete in every language and never promises that food is safe', async () => {
  const strings = Object.keys(textAnalysisLocale('en')).filter(key => /^(verdict|reason_)/.test(key))
  assert.ok(verdicts.every(verdict => strings.includes(`verdict_${verdict}`)))
  for (const language of ['en', 'te', 'hi']) {
    const instance = i18n.createInstance()
    await instance.init({ lng: language, resources: { [language]: { translation: textAnalysisLocale(language) } }, interpolation: { escapeValue: false } })
    for (const key of strings) {
      const text = key.startsWith('reason_')
        ? reasonText({ key: key.slice(7), names: ['milk', 'peanut'], date: today }, instance.t, language) : instance.t(key)
      assert.ok(text && text !== key, `${language} ${key}`)
      assert.doesNotMatch(text, /{{|undefined|null|\bsafe|healthy|harmless|good for you|సురక్షిత|ఆరోగ్యకర|सुरक्षित|स्वस्थ|सेहतमंद/i, `${language} ${key}`)
      if (language !== 'en') assert.doesNotMatch(text, /[a-z]/i, `${language} ${key}`)
    }
  }
})
