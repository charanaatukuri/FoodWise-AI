import test from 'node:test'
import assert from 'node:assert/strict'
import { countdown, daysLeft, familiarAmount, isEndDate, localToday, longDate } from '../src/labelFacts.js'

test('counts calendar days for future, current and past dates', () => {
  assert.equal(daysLeft('2027-04-09', '2026-12-17'), 113)
  assert.equal(daysLeft('2028-03-01', '2028-02-28'), 2)
  assert.deepEqual(countdown('expiry', '2026-12-18', '2026-12-17'), { key: 'expiresIn', days: 1 })
  assert.deepEqual(countdown('use_by', '2026-12-17', '2026-12-17'), { key: 'expiresToday', days: 0 })
  assert.deepEqual(countdown('expiry', '2026-12-15', '2026-12-17'), { key: 'expired', days: 2 })
  assert.deepEqual(countdown('best_before', '2026-12-15', '2026-12-17'), { key: 'bestPassed', days: 2 })
  assert.equal(localToday(new Date(2026, 11, 7, 23, 59)), '2026-12-07')
})

test('rejects invalid dates and separates end dates from start dates', () => {
  for (const value of ['', null, '2027-02-31', '09/04/2027']) assert.equal(countdown('expiry', value, '2026-12-17'), null)
  assert.equal(isEndDate('best_before'), true)
  assert.equal(isEndDate('manufactured'), false)
  assert.equal(longDate('2027-04-09', 'en'), '9 April 2027')
  assert.equal(longDate('2027-02-31', 'en'), null)
})

test('shows energy in kcal and sodium in mg', () => {
  assert.deepEqual(familiarAmount('energy', '3012.480', 'kJ'), { value: '720', unit: 'kcal' })
  assert.deepEqual(familiarAmount('sodium', '0.465', 'g'), { value: '465', unit: 'mg' })
  assert.equal(familiarAmount('protein', '10.5', 'g'), null)
  assert.equal(familiarAmount('energy', 'unknown', 'kJ'), null)
})
