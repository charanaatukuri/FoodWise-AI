import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { createServer } from 'vite'
import { allergyChoices, loadAllergies, matchAllergies, saveAllergies } from '../src/personalCheck.js'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'
import { uiLocale } from '../src/uiLocales.js'

const statement = (kind, allergens, alternatives = []) => ({
  kind, allergens, original_text: '', alternative_groups: alternatives.map(group => ({ allergens: group, unresolved_terms: [] })),
})
const evidence = (...allergens) => ({ kind: 'ingredient_derived', original_text: '', candidates: allergens.map(allergen => ({ allergen })) })
const label = (statements = [], ingredientEvidence = [], status = 'complete') =>
  ({ allergens: { status, data: { statements, ingredient_evidence: ingredientEvidence } } })
const summary = check => check.matches.map(({ level, allergen, chosen }) => `${level}:${allergen}:${chosen.join('+')}`)

test('nothing chosen asks the user to set up allergies, whatever the label says', () => {
  for (const chosen of [[], undefined, null, 'milk', ['not_an_allergen']]) {
    const check = matchAllergies(label([statement('explicit', ['milk'])]), chosen)
    assert.equal(check.status, 'noChoice')
    assert.deepEqual(check.matches, [])
  }
})

test('no match is reported as no match, never as safe', () => {
  const check = matchAllergies(label([statement('explicit', ['soy'])], [evidence('wheat')]), ['milk', 'peanut'])
  assert.equal(check.status, 'noMatch')
  assert.deepEqual(check.matches, [])
  assert.equal(matchAllergies(label(), ['milk']).status, 'noMatch')
  for (const language of ['en', 'te', 'hi']) assert.doesNotMatch(uiLocale(language).forYouNoMatch, /safe|సురక్షిత|सुरक्षित/i)
})

test('a missing or unavailable allergen section is not reported as no match', () => {
  assert.equal(matchAllergies({}, ['milk']).status, 'notChecked')
  assert.equal(matchAllergies({ allergens: { status: 'unavailable', data: null } }, ['milk']).status, 'notChecked')
  assert.equal(matchAllergies(label([], [], 'partial'), ['milk']).status, 'noMatch')
})

test('a printed "contains" statement wins over weaker evidence for the same allergen', () => {
  const check = matchAllergies(label(
    [statement('precautionary', ['milk']), statement('explicit', ['milk'])], [evidence('milk')],
  ), ['milk'])
  assert.equal(check.status, 'match')
  assert.deepEqual(summary(check), ['contains:milk:milk'])
})

test('precautionary, shared facility and either/or statements count as "the label says it may contain"', () => {
  for (const printed of [
    statement('precautionary', ['milk']),
    statement('shared_facility', ['milk']),
    statement('explicit', [], [['milk', 'soy']]),
  ]) {
    assert.deepEqual(summary(matchAllergies(label([printed], [evidence('milk')]), ['milk'])), ['labelMay:milk:milk'])
  }
})

test('ingredient evidence alone gives the ingredient-name level', () => {
  const check = matchAllergies(label([], [evidence('milk'), { kind: 'ambiguous', original_text: '', candidates: [{ allergen: 'soy' }] }]), ['milk', 'soy'])
  assert.deepEqual(summary(check), ['ingredients:milk:milk', 'ingredients:soy:soy'])
})

test('an absence claim never hides other evidence', () => {
  const check = matchAllergies(label([statement('absence_claim', ['milk'])], [evidence('milk')]), ['milk'])
  assert.deepEqual(summary(check), ['ingredients:milk:milk'])
  assert.equal(matchAllergies(label([statement('absence_claim', ['milk'])]), ['milk']).status, 'uncertain')
})

test('a free-from claim is never followed by "No match found"', () => {
  const typed = original_text => ({ ...label([statement('unknown', [])]), original_text })
  for (const text of [
    'Contains no milk', 'Dairy-free', 'GLUTEN FREE', 'Made without nuts', "Doesn't contain egg", 'No added sulphites',
    'పాలు లేదు', 'గ్లూటెన్ రహితం', 'दूध नहीं है', 'ग्लूटेन मुक्त',
  ]) assert.equal(matchAllergies(typed(text), ['milk']).status, 'uncertain', text)
  for (const text of ['Batch No AB12', 'No. 5', 'Toll-free 1800', 'Sugar, salt']) {
    assert.equal(matchAllergies(typed(text), ['milk']).status, 'noMatch', text)
  }
})

test('ingredient evidence counts when the label prints no allergen statement', () => {
  const read = { ingredients: { status: 'complete', data: { ingredients: [{}] } } }
  const result = candidates => ({ ...label([], candidates, 'unavailable'), ...read })
  assert.deepEqual(summary(matchAllergies(result([evidence('milk')]), ['milk'])), ['ingredients:milk:milk'])
  assert.deepEqual(summary(matchAllergies(result([evidence('sulphite')]), ['sulphite'])), ['ingredients:sulphite:sulphite'])
  assert.equal(matchAllergies(result([]), ['milk']).status, 'noMatch')
  // Nothing was read at all, so the check did not run.
  assert.equal(matchAllergies(label([], [], 'unavailable'), ['milk']).status, 'notChecked')
})

test('groups match their narrower keys and keep both names', () => {
  const check = matchAllergies(label([statement('explicit', ['wheat'])], [evidence('cashew'), evidence('oats')]), ['gluten', 'tree_nuts'])
  assert.deepEqual(summary(check), ['contains:wheat:gluten', 'ingredients:cashew:tree_nuts', 'ingredients:oats:gluten'])
  // Choosing both wheat and gluten names both.
  assert.deepEqual(summary(matchAllergies(label([statement('explicit', ['wheat'])]), ['wheat', 'gluten'])), ['contains:wheat:wheat+gluten'])
  // A narrower choice does not match the wider group.
  assert.equal(matchAllergies(label([statement('explicit', ['gluten'])]), ['wheat']).status, 'noMatch')
})

test('several matches are listed, contains first, then label, then ingredient names', () => {
  const check = matchAllergies(label(
    [statement('precautionary', ['peanut']), statement('explicit', ['soy', 'milk'])], [evidence('egg'), evidence('fish')],
  ), ['egg', 'milk', 'peanut', 'soy'])
  assert.deepEqual(summary(check), ['contains:soy:soy', 'contains:milk:milk', 'labelMay:peanut:peanut', 'ingredients:egg:egg'])
})

test('a close spelling makes the check unclear instead of "no match"', () => {
  const unclear = [{ status: 'spelling', suggestion: 'refined wheat flour', children: [] }]
  const withNames = (base, ingredients) => ({ ...base, ingredients: { data: { ingredients } } })
  assert.equal(matchAllergies(withNames(label(), unclear), ['wheat']).status, 'unclearNames')
  assert.equal(matchAllergies(withNames(label(), [{ status: 'confirmed', children: unclear }]), ['wheat']).status, 'unclearNames')
  assert.equal(matchAllergies(withNames(label(), [{ status: 'recognised' }]), ['wheat']).status, 'noMatch')
  const match = matchAllergies(withNames(label([statement('explicit', ['milk'])]), unclear), ['milk'])
  assert.equal(match.status, 'match')
  assert.equal(match.unclear, true)
})

test('a printed "shellfish" counts for both shellfish choices', () => {
  for (const choice of ['crustacean', 'mollusc']) {
    assert.deepEqual(summary(matchAllergies(label([statement('explicit', ['shellfish'])]), [choice])), [`contains:shellfish:${choice}`])
  }
})

test('choices are stored safely and survive storage failures for this page', () => {
  const store = new Map()
  const storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) }
  assert.deepEqual(loadAllergies(storage), [])
  assert.equal(saveAllergies(['soy', 'milk', 'soy', 'unknown'], storage), true)
  assert.deepEqual(loadAllergies(storage), ['milk', 'soy'])
  store.set('foodwise.allergies', '{not json')
  assert.deepEqual(loadAllergies(storage), [])
  store.set('foodwise.allergies', '"milk"')
  assert.deepEqual(loadAllergies(storage), [])

  const broken = { getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') } }
  assert.equal(saveAllergies(['egg'], broken), false)
  assert.deepEqual(loadAllergies(broken), ['egg'])
  assert.deepEqual(loadAllergies(null), ['egg'])
  assert.equal(saveAllergies([], storage), true)
})

test('every choice and every allergen name has copy in English, Telugu and Hindi', () => {
  for (const language of ['en', 'te', 'hi']) {
    const names = textAnalysisLocale(language)
    for (const key of [...allergyChoices, 'almond', 'cashew', 'rye', 'barley', 'oats', 'spelt']) assert.ok(names[key], `${language} ${key}`)
  }
})

test('the "For you" panel renders each state with an icon and words in all three languages', async () => {
  const vite = await createServer({ server: { middlewareMode: true, ws: false, watch: null } })
  try {
    const { default: ForYou } = await vite.ssrLoadModule('/src/ForYou.jsx')
    for (const language of ['en', 'te', 'hi']) {
      const messages = {
        ...Object.fromEntries(Object.entries(uiLocale(language)).map(([key, text]) => [`ui.${key}`, text])),
        ...Object.fromEntries(Object.entries(textAnalysisLocale(language)).map(([key, text]) => [`text.${key}`, text])),
      }
      const t = (key, values = {}) => (messages[key] ?? key).replace(/{{(\w+)}}/g, (_, name) => values[name])
      const render = (result, chosen) => renderToStaticMarkup(createElement(MemoryRouter, null,
        createElement(ForYou, { result, chosen, t, language })))
      const name = key => t(`text.${key}`).toLocaleLowerCase(language)

      const none = render(label(), [])
      assert.ok(none.includes(t('ui.forYouSetup')))
      assert.ok(none.includes('href="/my-allergies"'))

      const clear = render(label(), ['milk'])
      assert.ok(clear.includes(t('ui.forYouNoMatch')))
      assert.ok(clear.includes('<svg'))

      const unsure = render(label([statement('absence_claim', ['milk'])]), ['milk'])
      assert.ok(unsure.includes(t('ui.forYouUncertain')))
      assert.ok(!unsure.includes(t('ui.forYouNoMatch')))
      assert.ok(unsure.includes('<svg'))

      const html = render(label([statement('precautionary', ['peanut']), statement('explicit', ['wheat'])], [evidence('milk')]),
        ['gluten', 'milk', 'peanut'])
      const contains = html.indexOf(t('ui.forYouContains', { allergen: name('wheat') }))
      const may = html.indexOf(t('ui.forYouLabelMay', { allergen: name('peanut') }))
      const ingredients = html.indexOf(t('ui.forYouIngredients', { allergen: name('milk') }))
      assert.ok(contains >= 0 && may > contains && ingredients > may, language)
      assert.ok(html.includes(t('ui.forYouChose', { chosen: name('gluten') })), language)
      assert.equal(html.split('<svg').length - 1, 4, 'one heading icon and one icon per match')
      assert.doesNotMatch(html, /{{/)
    }
  } finally {
    await vite.close()
  }
})
