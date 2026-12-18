import test from 'node:test'
import assert from 'node:assert/strict'
import { comparePackets, lowerPacket, packetFacts } from '../src/comparePackets.js'

const row = (nutrient, value, basis = 'per_100_g', extra = {}) => ({
  nutrient, basis, kind: 'nutrient',
  amount: { status: 'number', normalized_value: value, normalized_unit: 'g', qualifier: null, ...extra },
})
const packet = (values, totals = []) => packetFacts({
  original_text: 'Label', nutrition: { data: { values } }, whole_packet: { data: { nutrients: totals } },
})
const compare = (first, second, nutrient = 'sugars') => lowerPacket(packet(first), packet(second), nutrient)

test('names the packet with less of a nutrient, or says they are the same', () => {
  for (const nutrient of ['sugars', 'fat', 'saturated_fat']) {
    assert.equal(compare([row(nutrient, '4')], [row(nutrient, '9')], nutrient), 1)
    assert.equal(compare([row(nutrient, '9')], [row(nutrient, '4')], nutrient), 2)
    assert.equal(compare([row(nutrient, '4')], [row(nutrient, '4.0')], nutrient), 'same')
  }
  assert.equal(compare([row('sugars', '0')], [row('sugars', '0.1')]), 1)
})

test('compares salt using printed sodium', () => {
  assert.equal(compare([row('sodium', '0.6')], [row('sodium', '0.2')], 'salt'), 2)
  assert.equal(packet([row('sodium', '0.4')]).levels.find(item => item.nutrient === 'salt').grams, 1)
})

test('compares only when both packets use the same basis', () => {
  const drink = value => [row('sugars', value, 'per_100_ml')]
  assert.equal(compare(drink('4'), drink('9')), 1)
  assert.equal(compare(drink('4'), [row('sugars', '9')]), 'unknown')
  assert.equal(compare([row('sugars', '4')], drink('9')), 'unknown')
  assert.equal(compare([row('sugars', '4', 'per_serving')], [row('sugars', '9', 'per_serving')]), 'unknown')
})

test('missing and unclear values are never lower', () => {
  const clear = [row('sugars', '9')]
  const conflict = [{ nutrient: 'sugars', status: 'unknown', conflicted: true }]
  for (const values of [
    [],
    [row('sugars', null, 'per_100_g', { status: 'missing' })],
    [row('sugars', '4'), row('sugars', '5')],
    [row('sugars', '480')],
    [row('sugars', '0.5', 'per_100_g', { qualifier: '<' })],
  ]) {
    assert.equal(compare(values, clear), 'unknown')
    assert.equal(compare(clear, values), 'unknown')
    assert.equal(compare(values, values), 'unknown')
  }
  assert.equal(lowerPacket(packet([row('sugars', '4')], conflict), packet(clear), 'sugars'), 'unknown')
})

test('one nutrient that cannot be compared does not block another', () => {
  const first = [row('sugars', '4'), row('sodium', '0.1')]
  const second = [row('sugars', '9')]
  assert.equal(compare(first, second), 1)
  assert.equal(compare(first, second, 'salt'), 'unknown')
})

test('gives every nutrient its own verdict', () => {
  const first = [row('sugars', '4'), row('sodium', '0.6'), row('fat', '10')]
  const second = [row('sugars', '9'), row('sodium', '0.2'), row('fat', '10'), row('saturated_fat', '2')]
  assert.deepEqual(comparePackets(packet(first), packet(second)), [
    { nutrient: 'sugars', lower: 1 },
    { nutrient: 'salt', lower: 2 },
    { nutrient: 'fat', lower: 'same' },
    { nutrient: 'saturated_fat', lower: 'unknown' },
  ])
})

test('values calculated from a serving have a winner only when their rounding ranges do not overlap', () => {
  const calculated = (value, lower, upper) => packetFacts({
    original_text: 'Label', whole_packet: { data: { nutrients: [] } },
    nutrition: { data: { values: [row('fat', '5', 'per_serving')], per_100: { basis: 'per_100_g', values: [
      { source: { nutrient: 'fat' }, value, lower, upper, unit: 'g', qualifier: null }] } } },
  })
  const first = calculated('10', '9', '11')
  assert.equal(first.calculated, true)
  assert.equal(lowerPacket(first, packet([row('fat', '10.5')]), 'fat'), 'unknown')
  assert.equal(lowerPacket(first, packet([row('fat', '15')]), 'fat'), 1)
})
