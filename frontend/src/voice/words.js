// Spelling rules and the words that name a language, an allergen or a nutrient.
import { soundOf } from './sounds.js'

// One spelling for text that speech services and people write in more than one way.
export function normalize(text) {
  return text.normalize('NFC').toLowerCase()
    .replace(/[\u200b-\u200d\ufeff'’]/g, '') // Joiners and apostrophes
    .replace(/\u093c/g, '') // Hindi nukta: ज़ and ज
    .replace(/\u0901/g, '\u0902') // Hindi हाँ and हां
    .replace(/ళ్ళ/g, 'ళ్ల')
    .replace(/हिन्दी/g, 'हिंदी')
    .replace(/[०-९౦-౯]/g, digit => String(digit.codePointAt(0) % 0x80 - 0x66))
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .replace(/(?<!\S)(?:ఏం|ఏమిటి)(?!\S)/g, 'ఏమి')
    .trim()
}

// "tree nut*" is two words in order. A trailing * accepts any ending. bySound compares spelling loosely.
export const toWords = (phrase, bySound = false) => phrase.split(' ').map(text => {
  const word = bySound ? soundOf(normalize(text)) : normalize(text)
  // Short sounds start too many other words: చేప (fish) and cheppu (tell).
  return { word, prefix: text.endsWith('*') && (!bySound || word.length > 3) }
})
// One or two letters are too little to compare by sound.
export const distinct = words => words.length > 1 || words[0].word.length > 2
export const wordMatches = (token, { word, prefix }) => prefix ? token.startsWith(word) : token === word

const languageWords = {
  en: ['english', 'ఇంగ్లీష్*', 'ఇంగ్లిష్*', 'ఇంగ్లీషు*', 'ఆంగ్లం*', 'अंग्रेज़ी', 'इंग्लिश', 'angrezi', 'aanglam'],
  te: ['telugu', 'తెలుగు*', 'तेलुगु', 'तेलुगू', 'तेलगु'],
  hi: ['hindi', 'హిందీ*', 'హింది*', 'हिंदी'],
}

// Keys of allergyChoices in personalCheck.js. A word that can mean two groups is listed under both.
const allergenWords = {
  milk: ['milk', 'dairy', 'పాలు', 'పాల', 'పాలకు', 'మిల్క్', 'दूध', 'मिल्क', 'डेयरी', 'paalu', 'palu', 'paala', 'pala', 'doodh', 'dudh'],
  egg: ['egg', 'eggs', 'గుడ్డు*', 'గుడ్లు', 'గుడ్ల', 'కోడిగుడ్డు*', 'కోడిగుడ్లు', 'ఎగ్', 'अंडा', 'अंडे', 'अंडों', 'एग', 'anda', 'ande', 'guddu', 'gudlu'],
  peanut: ['peanut*', 'groundnut*', 'nut', 'nuts', 'వేరుశెనగ*', 'వేరుశనగ*', 'పల్లీ*', 'పీనట్*', 'నట్స్', 'मूंगफली', 'मूँगफली', 'पीनट', 'नट्स', 'mungfali', 'palli*'],
  tree_nuts: ['tree nut*', 'nut', 'nuts', 'almond*', 'cashew*', 'walnut*', 'pistachio*', 'చెట్ల కాయలు', 'బాదం*', 'జీడిపప్పు*', 'నట్స్',
    'पेड़ों के मेवे', 'मेवे', 'मेवा', 'बादाम', 'काजू', 'अखरोट', 'पिस्ता', 'नट्स', 'badam', 'kaju'],
  wheat: ['wheat', 'గోధుమ*', 'गेहूँ', 'गेंहू', 'गेहू', 'godhuma*', 'gehu'],
  gluten: ['gluten', 'గ్లూటెన్*', 'ग्लूटेन'],
  soy: ['soy', 'soya', 'soybean*', 'సోయా*', 'सोया', 'सोयाबीन'],
  fish: ['fish', 'చేప*', 'ఫిష్', 'मछली', 'फिश', 'chepa*', 'machli'],
  crustacean: ['crustacean*', 'shellfish', 'prawn*', 'shrimp*', 'crab*', 'lobster*', 'క్రస్టేషియన్*', 'రొయ్య*', 'పీత*',
    'क्रस्टेशियन', 'झींगा', 'झींगे', 'केकड़ा', 'केकड़े'],
  sesame: ['sesame', 'నువ్వులు', 'నువ్వుల*', 'तिल', 'til'],
  mustard: ['mustard', 'ఆవాలు', 'ఆవాల*', 'ఆవ', 'सरसों', 'राई'],
  sulphite: ['sulphite*', 'sulfite*', 'సల్ఫైట్*', 'सल्फाइट*'],
  mollusc: ['mollusc*', 'mollusk*', 'shellfish', 'squid', 'mussel*', 'oyster*', 'clam*', 'మొలస్క్*', 'స్క్విడ్', 'ఆల్చిప్ప*', 'मोलस्क', 'स्क्विड', 'सीप'],
  celery: ['celery', 'సెలెరీ*', 'अजमोद', 'सेलरी'],
  lupin: ['lupin*', 'లూపిన్*', 'ल्यूपिन'],
}

const nutrientWords = {
  sugars: ['sugar', 'sugars', 'చక్కెర*', 'పంచదార*', 'షుగర్*', 'चीनी', 'शक्कर', 'शर्करा', 'शुगर', 'chakkera*', 'panchadara', 'cheeni', 'chini', 'shakkar'],
  added_sugars: ['added sugar', 'added sugars', 'జోడించిన చక్కెర*', 'కలిపిన చక్కెర*', 'मिलाई गई शर्करा', 'मिलाई गई चीनी', 'ऐडेड शुगर'],
  salt: ['salt', 'sodium', 'ఉప్పు*', 'సోడియం*', 'సాల్ట్', 'नमक', 'सोडियम', 'uppu', 'namak'],
  fat: ['fat', 'fats', 'కొవ్వు*', 'ఫ్యాట్', 'वसा', 'फैट', 'चर्बी', 'kovvu'],
  saturated_fat: ['saturated fat', 'saturated fats', 'saturated', 'సంతృప్త కొవ్వు*', 'శాచురేటెడ్ ఫ్యాట్', 'संतृप्त वसा', 'सैचुरेटेड फैट'],
  trans_fat: ['trans fat', 'trans fats', 'transfat', 'ట్రాన్స్ కొవ్వు*', 'ట్రాన్స్ ఫ్యాట్', 'ट्रांस वसा', 'ट्रांस फैट'],
  energy: ['energy', 'calorie*', 'kcal', 'శక్తి', 'క్యాలరీ*', 'కేలరీ*', 'కెలోరీ*', 'ऊर्जा', 'कैलोरी*', 'कैलरी*'],
}

// Each list twice: as written, and by sound.
const compile = groups => [false, true].map(bySound => Object.entries(groups)
  .map(([key, phrases]) => [key, phrases.map(phrase => toWords(phrase, bySound)).filter(words => !bySound || distinct(words))]))
const languages = compile(languageWords)
const allergens = compile(allergenWords)
const nutrients = compile(nutrientWords)
export const namedWords = bySound => [languages, allergens, nutrients].flatMap(lists => lists[Number(bySound)].flatMap(([, phrases]) => phrases.flat()))
const longest = 3

// Longer names are taken first, so "tree nuts" never also counts as "nuts".
function findKeys(tokens, groups) {
  const found = new Set()
  const used = new Set()
  for (let length = longest; length > 0; length -= 1) {
    for (let start = 0; start + length <= tokens.length; start += 1) {
      const places = Array.from({ length }, (_, index) => start + index)
      if (places.some(place => used.has(place))) continue
      const keys = groups.filter(([, phrases]) => phrases.some(words =>
        words.length === length && words.every((word, index) => wordMatches(tokens[start + index], word)))).map(([key]) => key)
      if (!keys.length) continue
      keys.forEach(key => found.add(key))
      places.forEach(place => used.add(place))
    }
  }
  // The order of the list, not of the sentence, keeps replies the same each time.
  return { keys: groups.map(([key]) => key).filter(key => found.has(key)), used }
}

export const findLanguages = (tokens, bySound) => findKeys(tokens, languages[Number(bySound)])
export const findNutrients = (tokens, bySound) => findKeys(tokens, nutrients[Number(bySound)])
export const findAllergens = (tokens, bySound) => findKeys(tokens, allergens[Number(bySound)])
