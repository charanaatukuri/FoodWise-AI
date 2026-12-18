// Turns what the user said into one intent, with fixed rules and no network.
// Each entry is a set of words that must all be heard, in any order. A trailing * accepts any ending,
// which covers Telugu and Hindi word endings. More matching words win. A tie is never guessed.

const keywords = {
  en: {
    go_home: ['home', 'go home', 'back home', 'go back home', 'main page', 'main menu', 'main screen', 'first page', 'start page'],
    go_back: ['back', 'go back', 'previous', 'previous page', 'last page', 'return', 'one step back'],
    help: ['help', 'help me', 'what can say', 'what should say', 'what can ask', 'what can do', 'how use', 'commands'],
    stop: ['stop', 'stop talking', 'stop speaking', 'quiet', 'be quiet', 'silence', 'silent', 'enough', 'shut up'],
    repeat: ['repeat', 'again', 'say again', 'once more', 'one more time', 'what did say', 'pardon', 'come again'],
    continue: ['continue', 'next', 'next step', 'go on', 'go ahead', 'carry on', 'proceed', 'move on'],
    yes: ['yes', 'yes please', 'yeah', 'yep', 'ok', 'okay', 'sure', 'of course'],
    no: ['no', 'no thanks', 'no thank you', 'nope', 'not now', 'cancel', 'dont want'],
    check_freshness: ['fresh', 'food fresh', 'freshness', 'spoiled', 'spoilt', 'rotten', 'gone bad', 'still good'],
    expiry_date: ['expiry', 'expiry date', 'expire*', 'best before', 'use by', 'which date', 'what date', 'out of date'],
    alternatives: ['instead', 'eat instead', 'alternative*', 'healthier', 'better option', 'other option', 'substitute', 'something else eat'],
  },
  te: {
    go_home: ['హోమ్*', 'హోం*', 'హోమ్* వెనక్కి', 'ఇంటికి', 'మొదటి పేజీ*', 'ముఖ్య పేజీ*', 'ప్రధాన పేజీ*', 'మెయిన్ పేజీ*', 'modati page'],
    go_back: ['వెనక్కి', 'వెనక*', 'వెనుక*', 'మునుపటి', 'మునుపటి పేజీ*', 'ముందటి పేజీ*', 'తిరిగి వెళ్లు', 'బ్యాక్', 'venakki', 'venuka*'],
    help: ['సహాయం', 'సాయం', 'హెల్ప్', 'ఏమి చెప్పగల*', 'ఏమి చెప్పాలి', 'ఏమి చెప్పొచ్చు', 'ఏమి అడగ*', 'ఎలా వాడాలి', 'ఎలా ఉపయోగించాలి', 'sahayam'],
    stop: ['ఆపు*', 'ఆపండి', 'ఆపేయ్', 'ఆగు', 'ఆగండి', 'చాలు', 'నిశ్శబ్దం*', 'మాట్లాడకు', 'మాట్లాడవద్దు', 'స్టాప్', 'aapu', 'apu', 'chalu'],
    repeat: ['మళ్లీ', 'మళ్లీ చెప్పు', 'మళ్లీ చెప్పండి', 'మరోసారి', 'ఇంకోసారి', 'ఇంకొకసారి', 'తిరిగి చెప్పు', 'ఏమి చెప్పావు', 'ఏమన్నావు', 'రిపీట్', 'malli cheppu', 'malli'],
    continue: ['కొనసాగించు', 'కొనసాగించండి', 'కొనసాగు', 'తర్వాత', 'తరువాత', 'తదుపరి', 'ముందుకు', 'కంటిన్యూ', 'నెక్స్ట్', 'konasaginchu', 'tarvata'],
    yes: ['అవును', 'అవునండి', 'సరే', 'సరేనండి', 'హా', 'ఓకే', 'అలాగే', 'కావాలి', 'avunu', 'sare'],
    no: ['వద్దు', 'వద్దండి', 'ఇప్పుడు వద్దు', 'లేదు', 'కాదు', 'అక్కర్లేదు', 'అవసరం లేదు', 'నో', 'vaddu', 'kaadu'],
    check_freshness: ['తాజా*', 'ఫ్రెష్*', 'పాడైపోయిందా', 'పాడైంది*', 'పాడైందా', 'చెడిపోయిందా', 'చెడిపోయింది', 'కుళ్లి*', 'taja*'],
    expiry_date: ['గడువు', 'గడువు తేదీ', 'తేదీ', 'ఎక్స్పైరీ', 'ఎక్స్పైరీ డేట్', 'ఎప్పటి వరకు', 'ఎప్పటిలోపు', 'gaduvu'],
    alternatives: ['బదులు', 'బదులుగా', 'బదులు* ఏమి తిన*', 'ప్రత్యామ్నాయ*', 'వేరే ఏమి తిన*', 'ఇంకా ఏమి తిన*', 'ఇంకేమి తిన*', 'badulu*'],
  },
  hi: {
    go_home: ['होम', 'होम वापस', 'घर', 'मुख्य पेज', 'मुख्य पृष्ठ', 'पहला पेज', 'पहले पेज', 'मेन पेज', 'mukhya page'],
    go_back: ['वापस', 'पीछे', 'पिछल*', 'पिछल* पेज', 'बैक', 'लौट*', 'wapas', 'vapas', 'peeche', 'piche'],
    help: ['मदद', 'सहायता', 'हेल्प', 'क्या बोल सकत*', 'क्या कह सकत*', 'क्या पूछ सकत*', 'क्या बोलूँ', 'क्या बोलना', 'क्या कहना', 'कैसे इस्तेमाल', 'madad'],
    stop: ['रुको', 'रुकें', 'रुकिए', 'रुक जाओ', 'बंद', 'बंद करो', 'चुप', 'बस', 'शांत', 'मत बोलो', 'स्टॉप', 'ruko', 'chup', 'bas'],
    repeat: ['फिर से', 'फिर से बोलो', 'फिर से बताओ', 'दोबारा', 'दुबारा', 'एक बार और', 'दोहरा*', 'क्या कहा', 'क्या बोला', 'रिपीट', 'phir se', 'dobara'],
    continue: ['जारी', 'जारी रखें', 'आगे', 'आगे बढ़ो', 'आगे बढ़ें', 'अगला', 'अगला कदम', 'कंटिन्यू', 'नेक्स्ट', 'aage', 'agla'],
    yes: ['हाँ', 'जी', 'जी हाँ', 'ठीक', 'ठीक है', 'ओके', 'बिल्कुल', 'ज़रूर', 'haan', 'theek hai'],
    no: ['नहीं', 'जी नहीं', 'ना', 'अभी नहीं', 'नहीं चाहिए', 'मत', 'रहने दो', 'नो', 'nahi', 'nahin'],
    check_freshness: ['ताज़ा', 'ताज़ी', 'ताज़े', 'ताज़गी', 'ख़राब', 'सड़*', 'बासी', 'फ्रेश', 'taza', 'taaza', 'kharab'],
    expiry_date: ['तारीख', 'समाप्ति', 'समाप्ति तिथि', 'एक्सपायरी', 'एक्सपायरी डेट', 'एक्सपायर', 'कब तक', 'kab tak'],
    alternatives: ['बदले', 'बदले क्या खा*', 'जगह क्या खा*', 'बजाय', 'विकल्प', 'और क्या खा*', 'दूसरा क्या खा*', 'badle', 'vikalp'],
  },
}

// One spelling for text that speech services and people write in more than one way.
export function normalize(text) {
  return text.normalize('NFC').toLowerCase()
    .replace(/[\u200b-\u200d\ufeff'’]/g, '') // Joiners and apostrophes
    .replace(/\u093c/g, '') // Hindi nukta: ज़ and ज
    .replace(/\u0901/g, '\u0902') // Hindi हाँ and हां
    .replace(/ళ్ళ/g, 'ళ్ల')
    .replace(/[०-९౦-౯]/g, digit => String(digit.codePointAt(0) % 0x80 - 0x66))
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .replace(/(?<!\S)(?:ఏం|ఏమిటి)(?!\S)/g, 'ఏమి')
    .trim()
}

// Polite and connecting words. Outside a keyword set they never count against a match.
const fillers = new Set(normalize(`please the a an to me my i you can could would want will do does is are it its this that in of for on at and
  go now show tell take screen page app foodwise hey sir madam
  దయచేసి నాకు నన్ను నేను నువ్వు మీరు ఈ ఇది ఇందులో దీనికి దీని ఆహారం పేజీ పేజీకి వెళ్లు వెళ్లండి వెళ్దాం తీసుకెళ్లు చేయి చేయండి చెయ్యి ఉందా ఉంది ఇప్పుడు కొంచెం ఒకసారి
  कृपया मुझे मैं मुझको आप आपने यह ये इस इसके इसकी इसका है हैं था का की के को पर में से तो पेज जाओ जाएं जाना जाइए चलो चलें चलिए ले करो करें कीजिए दीजिए खाना अब ज़रा हो गया गई`).split(' '))

const numberWords = [
  ['one', 'first', 'ఒకటి', 'ఒకటవ', 'మొదటిది', 'एक', 'पहला', 'okati', 'ek'],
  ['two', 'second', 'రెండు', 'రెండవ', 'రెండోది', 'दो', 'दूसरा', 'rendu'],
  ['three', 'third', 'మూడు', 'మూడవ', 'మూడోది', 'तीन', 'तीसरा', 'moodu', 'teen'],
  ['four', 'fourth', 'నాలుగు', 'నాలుగవ', 'నాలుగోది', 'चार', 'चौथा', 'nalugu', 'char'],
].map(words => words.map(normalize))
const numberFillers = new Set(['number', 'option', 'నంబర్', 'నెంబర్', 'नंबर'].map(normalize))

// Yes and no must be nearly the whole answer. "No sugar" is not a "no".
const answers = new Set(['yes', 'no'])
const leastShare = intent => answers.has(intent) ? 0.75 : 0.4
// Only an intent with an action of its own can be offered as a choice.
const choosable = intent => !answers.has(intent) && intent !== 'number' && intent !== 'unclear'
const orWords = new Set(['or', 'లేదా', 'या'].map(normalize))

const rules = Object.fromEntries(Object.entries(keywords).map(([lang, intents]) => [lang,
  Object.entries(intents).map(([intent, sets]) => [intent, sets.map(set =>
    set.split(' ').map(word => ({ word: normalize(word), prefix: word.endsWith('*') })))])]))

function bestSet(tokens, sets) {
  let best = { words: 0, share: 0 }
  for (const set of sets) {
    const used = new Set()
    for (const { word, prefix } of set) {
      const place = tokens.findIndex((token, index) => !used.has(index) && (prefix ? token.startsWith(word) : token === word))
      if (place < 0) break
      used.add(place)
    }
    if (used.size < set.length || used.size <= best.words) continue
    const counted = tokens.filter((token, index) => used.has(index) || !fillers.has(token))
    best = { words: used.size, share: used.size / counted.length }
  }
  return best
}

function spokenNumber(tokens) {
  const left = tokens.filter(token => !numberFillers.has(token))
  if (left.length !== 1) return 0
  return /^[1-4]$/.test(left[0]) ? Number(left[0]) : numberWords.findIndex(words => words.includes(left[0])) + 1
}

function matchIn(tokens, lang) {
  return rules[lang].map(([intent, sets]) => ({ intent, ...bestSet(tokens, sets) }))
    .filter(({ intent, words, share }) => words && share >= leastShare(intent))
    .sort((a, b) => b.words - a.words)
}

// Returns { intent, slots, confidence }, or { intent: 'unclear', options } with two intents or none.
// The app language is tried first. The others follow, because people mix languages.
export function matchIntent(transcript, lang) {
  const tokens = normalize(transcript).split(' ').filter(Boolean)
  const number = spokenNumber(tokens)
  if (number) return { intent: 'number', slots: { number }, confidence: 1 }
  // "Home or back" names two intents, even though "back home" is one.
  const or = tokens.findIndex(token => orWords.has(token))
  if (or > 0) {
    const sides = [tokens.slice(0, or), tokens.slice(or + 1)].map(side => matchIntent(side.join(' '), lang))
    const options = sides.map(side => side.intent)
    if (options.every(choosable)) return options[0] === options[1] ? sides[0] : { intent: 'unclear', options }
  }
  for (const language of [lang, ...Object.keys(rules).filter(other => other !== lang)]) {
    const [first, second] = matchIn(tokens, language)
    if (!first) continue
    if (first.words !== second?.words) return { intent: first.intent, slots: {}, confidence: first.share }
    const options = [first.intent, second.intent]
    return { intent: 'unclear', options: options.every(choosable) ? options : [] }
  }
  return { intent: 'unclear', options: [] }
}
