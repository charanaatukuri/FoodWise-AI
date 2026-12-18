import test from 'node:test'
import assert from 'node:assert/strict'
import { everydayAmounts, levelFor, nutrientLevels, sodiumToSalt } from '../src/chooseWisely.js'

const row = (nutrient, value, basis = 'per_100_g', extra = {}) => ({
  nutrient, basis, kind: 'nutrient',
  amount: { status: 'number', normalized_value: value, normalized_unit: 'g', qualifier: null, ...extra },
})
const total = (nutrient, value, extra = {}) => ({ nutrient, status: 'value', value, unit: 'g', conflicted: false, ...extra })
const level = (rows, nutrient, packet = []) =>
  nutrientLevels(rows, packet).levels.find(item => item.nutrient === nutrient).level

test('a value on a limit keeps the lower level and a value above it moves up', () => {
  const limits = {
    per_100_g: { sugars: [5, 22.5], salt: [0.3, 1.5], fat: [3, 17.5], saturated_fat: [1.5, 5] },
    per_100_ml: { sugars: [2.5, 11.25], salt: [0.3, 0.75], fat: [1.5, 8.75], saturated_fat: [0.75, 2.5] },
  }
  for (const [basis, nutrients] of Object.entries(limits)) {
    for (const [nutrient, [low, high]] of Object.entries(nutrients)) {
      assert.equal(levelFor(nutrient, low, basis), 'low', `${basis} ${nutrient}`)
      assert.equal(levelFor(nutrient, low + 0.01, basis), 'medium', `${basis} ${nutrient}`)
      assert.equal(levelFor(nutrient, high, basis), 'medium', `${basis} ${nutrient}`)
      assert.equal(levelFor(nutrient, high + 0.01, basis), 'high', `${basis} ${nutrient}`)
    }
  }
})

test('sodium becomes salt before it is judged', () => {
  assert.equal(sodiumToSalt(0.4), 1)
  assert.equal(level([row('sodium', '0.12')], 'salt'), 'low')
  assert.equal(level([row('sodium', '0.6')], 'salt'), 'medium')
  assert.equal(level([row('sodium', '0.601')], 'salt'), 'high')
})

test('printed salt is used as it is, and only when sodium is missing', () => {
  const grams = rows => nutrientLevels(rows, []).levels.find(item => item.nutrient === 'salt').grams
  assert.equal(level([row('salt', '1')], 'salt'), 'medium')
  assert.equal(grams([row('salt', '1')]), 1)
  assert.equal(grams([row('sodium', null, 'per_100_g', { status: 'missing' }), row('salt', '1')]), 1)
  assert.equal(grams([row('sodium', '0.8'), row('salt', '1')]), 2)
  assert.equal(level([row('sodium', '0.1'), row('sodium', '0.9'), row('salt', '1')], 'salt'), 'unclear')
  assert.equal(nutrientLevels([row('salt', '1', 'per_100_ml')], []).basis, 'per_100_ml')
  assert.equal(everydayAmounts([total('salt', '2')]).salt.grams, 2)
  assert.equal(everydayAmounts([total('sodium', null, { status: 'unknown' }), total('salt', '2')]).salt.grams, 2)
  assert.equal(everydayAmounts([total('sodium', null, { status: 'unknown', conflicted: true }), total('salt', '2')]).salt, null)
})

test('drink limits apply only when the label has no per 100 g values', () => {
  const cola = row('sugars', '12', 'per_100_ml')
  assert.equal(nutrientLevels([cola], []).basis, 'per_100_ml')
  assert.equal(level([cola], 'sugars'), 'high')
  assert.equal(nutrientLevels([cola, row('sugars', '12')], []).basis, 'per_100_g')
  assert.equal(level([cola, row('sugars', '12')], 'sugars'), 'medium')
})

test('missing and unclear values never receive a level', () => {
  assert.equal(level([], 'fat'), 'missing')
  assert.equal(level([row('fat', null, 'per_100_g', { status: 'missing' })], 'fat'), 'missing')
  assert.equal(level([row('fat', '4', 'per_serving')], 'fat'), 'unclear')
  assert.equal(level([row('fat', '4'), row('fat', '9')], 'fat'), 'unclear')
  assert.equal(level([row('fat', '4')], 'fat', [total('fat', null, { status: 'unknown', conflicted: true })]), 'unclear')
  assert.equal(level([row('fat', '480')], 'fat'), 'unclear')
  assert.equal(level([row('fat', '0.5', 'per_100_g', { qualifier: '<' })], 'fat'), 'low')
  assert.equal(level([row('fat', '5', 'per_100_g', { qualifier: '<' })], 'fat'), 'unclear')
  assert.equal(level([row('fat', '17.5', 'per_100_g', { qualifier: '>' })], 'fat'), 'high')
})

test('packet totals become teaspoons and a share of the daily salt limit', () => {
  assert.deepEqual(everydayAmounts([total('sugars', '32'), total('sodium', '0.8')]), {
    sugar: { teaspoons: 8, underHalf: false }, salt: { grams: 2, percent: 40 },
  })
  assert.equal(everydayAmounts([total('sugars', '1.9')]).sugar.underHalf, true)
  for (const packet of [
    [],
    [total('sugars', '32', { conflicted: true }), total('sodium', '0.8', { conflicted: true })],
    [total('sugars', null, { status: 'bounded' }), total('sodium', null, { status: 'unknown' })],
  ]) assert.deepEqual(everydayAmounts(packet), { sugar: null, salt: null })
})

const perServing = (basis, ...values) => ({
  basis, values: values.map(([nutrient, value, lower = value, upper = value, qualifier = null]) =>
    ({ source: { nutrient, basis: 'per_serving' }, value, lower, upper, unit: 'g', qualifier })),
})

test('values calculated from one serving are judged and marked', () => {
  const printed = [row('fat', '5', 'per_serving'), row('fat', '10', 'per_packet')]
  const found = nutrientLevels(printed, [], perServing('per_100_g', ['fat', '1.96', '1.76', '2.16']))
  assert.deepEqual([found.basis, found.calculated], ['per_100_g', true])
  assert.equal(found.levels.find(item => item.nutrient === 'fat').level, 'low')
  assert.equal(nutrientLevels([row('sugars', '30', 'per_serving')], [], perServing('per_100_ml', ['sugars', '12'])).basis, 'per_100_ml')
})

test('printed values per 100 are never replaced, and no serving weight means no level', () => {
  const printed = [row('fat', '20'), row('fat', '1', 'per_serving')]
  const found = nutrientLevels(printed, [], perServing('per_100_g', ['fat', '1']))
  assert.equal(found.calculated, false)
  assert.equal(found.levels.find(item => item.nutrient === 'fat').level, 'high')
  const unknown = nutrientLevels([row('fat', '1', 'per_serving')], [], null)
  assert.equal(unknown.calculated, false)
  assert.equal(unknown.levels.find(item => item.nutrient === 'fat').level, 'unclear')
})

test('a zero rounded down in a tiny serving is never called low', () => {
  const found = nutrientLevels([row('sugars', '0', 'per_serving')], [], perServing('per_100_g', ['sugars', '0', '0', '100']))
  assert.equal(found.levels.find(item => item.nutrient === 'sugars').level, 'unclear')
})

test('a rating built on a flagged number is marked and keeps its level', () => {
  const warnings = [{ code: 'check_number_on_pack', span: [1, 5] }, { code: 'unknown_basis', span: [7, 9] }]
  const printed = [row('sodium', '0.226', 'per_100_ml', { span: [1, 5] }), row('fat', '0', 'per_100_ml', { span: [7, 9] })]
  const { levels } = nutrientLevels(printed, [], null, warnings)
  const found = nutrient => levels.find(item => item.nutrient === nutrient)
  assert.deepEqual([found('salt').level, found('salt').check], ['medium', true])
  assert.deepEqual([found('fat').level, found('fat').check], ['low', false])
  assert.equal(found('sugars').check, false)
  assert.equal(nutrientLevels(printed, []).levels.some(item => item.check), false)
})

test('a value calculated from a flagged serving number is marked too', () => {
  const per100 = perServing('per_100_g', ['sugars', '29.6'])
  per100.values[0].source.amount = { span: [3, 8] }
  const { levels } = nutrientLevels([row('sugars', '14.8', 'per_serving', { span: [3, 8] })], [], per100,
    [{ code: 'check_this_number', span: [3, 8] }])
  const sugars = levels.find(item => item.nutrient === 'sugars')
  assert.deepEqual([sugars.level, sugars.check], ['high', true])
})
