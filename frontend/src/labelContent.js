// Decides whether photo text holds anything worth analysing. It only controls a hint, never the analysis.

const heading = new RegExp('(?:^|[^\\p{L}])(?:[il]ngred[il]ents?|composition|పదార్థాలు|పదార్థాల జాబితా|సామగ్రి'
  + '|सामग्री|सामग्रियाँ|घटक)[^\\p{L}\\p{N}]+[\\p{L}\\p{N}]', 'iu')

// A list can be read without its heading. Two common foods in a comma list tell it apart from an address.
const commonFood = new RegExp('sugar|salt|flour|\\boil\\b|milk|water|wheat|rice|starch|spice|cocoa|butter|maida|besan|emulsifier'
  + '|flavou?r|acidity|preservative|\\b(?:ins|e)[ -]?\\d{3}'
  + '|చక్కెర|ఉప్పు|నూనె|పిండి|పాల|నీరు|గోధుమ|चीनी|नमक|तेल|आटा|मैदा|दूध|पानी|गेहूं|गेहूँ', 'iu')

const nutrientRow = new RegExp('^[\\s|]*(?:energy|calories|protein|(?:total )?(?:carbohydrate|sugar|fat)|saturated fat|trans fat'
  + '|(?:dietary )?fib(?:er|re)|sodium|salt|cholesterol|added sugar|శక్తి|కేలరీలు|ప్రోటీన్|మాంసకృత్తులు|కార్బోహైడ్రేట్లు'
  + '|(?:మొత్తం )?(?:చక్కెరలు|కొవ్వు)|సంతృప్త కొవ్వు|పీచు|సోడియం|ఉప్పు|ऊर्जा|कैलोरी|प्रोटीन|(?:कुल )?(?:कार्बोहाइड्रेट|शर्करा|वसा)'
  + '|संतृप्त वसा|फाइबर|सोडियम|नमक)s?(?!\\p{L})[^\\p{N}\\n]{0,24}\\p{N}', 'iu')

export function hasLabelContent(text) {
  const value = String(text ?? '').normalize('NFC')
  if (heading.test(value)) return true
  if (value.split(/\r?\n/).some(line => nutrientRow.test(line))) return true
  const parts = value.split(/[,،;]/)
  return parts.length >= 3 && parts.filter(part => commonFood.test(part)).length >= 2
}
