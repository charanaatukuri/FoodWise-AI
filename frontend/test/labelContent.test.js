import test from 'node:test'
import assert from 'node:assert/strict'
import { hasLabelContent } from '../src/labelContent.js'

test('finds an ingredient list or a nutrition row in three languages', () => {
  for (const text of [
    'Ingredients: Sugar', 'INGREDIENTS\nWheat flour, salt', 'lngredients: oats', 'Refined wheat flour, sugar, palm oil, salt',
    'Nutrition Facts\nTotal Fat 5g 6% 10g 13%', 'Calories 220 440', '| Energy | 125 kcal |', 'Protein (g) 8',
    'పదార్థాలు: చక్కెర', 'ప్రోటీన్ ౨ గ్రా', 'सामग्री: चीनी', 'सोडियम 30 मिलीग्राम', 'चीनी, नमक, तेल',
  ]) assert.equal(hasLabelContent(text), true, text)
})

test('other packet text has neither', () => {
  for (const text of [
    '', null, 'Nutrition Facts', 'Ingredients', 'Crunchy Bites\nBest before 20/06/2027\nMRP Rs 20',
    'Mfd by ABC Foods, Plot 4, Hyderabad, Telangana, India', 'Salted Butter Cookies\nNet weight 100 g', 'x7 |l~ 3g ..',
  ]) assert.equal(hasLabelContent(text), false, String(text))
})
