// Personal allergy check: which allergens the user avoids, and where a result mentions them.
// Keys are the ones the allergen service already returns. Nothing here can prove a food is free from an allergen.

export const allergyChoices = [
  'milk', 'egg', 'peanut', 'tree_nuts', 'wheat', 'gluten', 'soy', 'fish', 'crustacean', 'sesame', 'mustard',
]

// A chosen group also matches the narrower keys the service reports.
const groups = {
  tree_nuts: ['tree_nuts', 'almond', 'cashew'],
  gluten: ['gluten', 'wheat', 'rye', 'barley', 'oats', 'spelt'],
}

// Strongest evidence first. The panel lists matches in this order.
export const matchLevels = ['contains', 'labelMay', 'ingredients']

const storageKey = 'foodwise.allergies'
let unsaved = null

const items = value => Array.isArray(value) ? value : []
const clean = keys => allergyChoices.filter(key => items(keys).includes(key))

// Falls back to choices kept in memory when storage is unavailable or holds something unexpected.
export function loadAllergies(storage = globalThis.localStorage) {
  try {
    const stored = storage?.getItem(storageKey)
    if (stored != null) return clean(JSON.parse(stored))
  } catch { /* Storage may be unavailable or hold invalid JSON. */ }
  return unsaved ? [...unsaved] : []
}

// Returns false when the choice is kept for this page only.
export function saveAllergies(keys, storage = globalThis.localStorage) {
  const chosen = clean(keys)
  unsaved = chosen
  try {
    storage.setItem(storageKey, JSON.stringify(chosen))
    unsaved = null
    return true
  } catch {
    return false
  }
}

const chosenFor = (allergen, chosen) =>
  chosen.filter(key => (groups[key] ?? [key]).includes(allergen))

/**
 * Compares one analysis result with the chosen allergens.
 * status: 'noChoice' | 'notChecked' | 'noMatch' | 'match'
 * matches: [{ level, allergen, chosen: [...] }], with "contains" first. Each allergen appears once,
 * at its strongest level. An absence claim ("milk-free") never removes or reduces a match.
 */
export function matchAllergies(result, chosenKeys) {
  const chosen = clean(chosenKeys)
  if (!chosen.length) return { status: 'noChoice', chosen, matches: [] }
  const section = result?.allergens
  if (!section?.data || section.status === 'unavailable') return { status: 'notChecked', chosen, matches: [] }

  const found = new Map()
  const add = (allergen, level) => {
    const previous = found.get(allergen)
    if (!previous || matchLevels.indexOf(level) < matchLevels.indexOf(previous)) found.set(allergen, level)
  }
  for (const statement of items(section.data.statements)) {
    if (statement.kind === 'absence_claim') continue
    for (const allergen of items(statement.allergens)) add(allergen, statement.kind === 'explicit' ? 'contains' : 'labelMay')
    // "Milk or soy": the label does not say which one applies.
    for (const group of items(statement.alternative_groups)) {
      for (const allergen of items(group.allergens)) add(allergen, 'labelMay')
    }
  }
  for (const row of items(section.data.ingredient_evidence)) {
    for (const candidate of items(row.candidates)) add(candidate.allergen, 'ingredients')
  }

  const matches = []
  for (const [allergen, level] of found) {
    const avoided = chosenFor(allergen, chosen)
    if (avoided.length) matches.push({ level, allergen, chosen: avoided })
  }
  matches.sort((a, b) => matchLevels.indexOf(a.level) - matchLevels.indexOf(b.level))
  return { status: matches.length ? 'match' : 'noMatch', chosen, matches }
}
