import { nutrientLevels } from './chooseWisely.js'
import { countIngredients } from './labelFacts.js'

const previewLength = 120

// Only a barcode lookup gives a product name. Otherwise the start of the label text identifies the packet.
export function labelPreview(text) {
  const letters = Array.from(String(text ?? '').replace(/\s+/g, ' ').trim())
  if (letters.length <= previewLength) return letters.join('')
  return `${letters.slice(0, previewLength).join('').replace(/\s\S*$/, '')}…`
}

export function packetFacts(result) {
  const list = value => Array.isArray(value) ? value : []
  const printed = list(result.nutrition?.data?.values).filter(row => row.kind === 'nutrient')
  return {
    preview: result.productName || labelPreview(result.original_text),
    ...nutrientLevels(printed, list(result.whole_packet?.data?.nutrients), result.nutrition?.data?.per_100),
    ingredients: countIngredients(result.ingredients?.data?.ingredients),
  }
}

// Only an exact value that received a level can be compared. "Less than 0.5 g" is not exact.
function exactItem(facts, nutrient) {
  const found = facts.levels.find(item => item.nutrient === nutrient)
  return found && !['missing', 'unclear'].includes(found.level) && !found.qualifier ? found : null
}

// Returns which packet has less of one nutrient: 1, 2, 'same' or 'unknown'. It never ranks the packets overall.
export function lowerPacket(first, second, nutrient) {
  if (first.basis !== second.basis) return 'unknown'
  const [one, two] = [exactItem(first, nutrient), exactItem(second, nutrient)]
  if (one === null || two === null) return 'unknown'
  // Values calculated from a serving are only as exact as the printed rounding, so overlapping ranges have no winner.
  if (one.range || two.range) {
    const [a, b] = [one.range ?? [one.grams, one.grams], two.range ?? [two.grams, two.grams]]
    return a[1] < b[0] ? 1 : b[1] < a[0] ? 2 : 'unknown'
  }
  return one.grams === two.grams ? 'same' : one.grams < two.grams ? 1 : 2
}

// One verdict for every nutrient in the table, in the same order.
export function comparePackets(first, second) {
  return first.levels.map(({ nutrient }) => ({ nutrient, lower: lowerPacket(first, second, nutrient) }))
}
