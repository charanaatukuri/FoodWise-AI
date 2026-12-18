import { findAllergens, findLanguages, normalize, toWords, wordMatches } from './words.js'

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
    scan_label: ['scan', 'scan label', 'scan packet', 'scan food', 'scan barcode', 'barcode', 'what in food', 'whats in food', 'what in packet', 'whats in packet', 'about food', 'about packet', 'check label', 'check packet', 'ingredients'],
    type_label: ['type', 'typing', 'type label', 'type text', 'type ingredients', 'enter text', 'write label', 'use keyboard'],
    my_allergies: ['allergy', 'allergies', 'allergic', 'my allergies', 'allergy list', 'add allergy'],
    language: ['language', 'change language', 'other language', 'different language', 'switch language', 'choose language'],
    assisted_on: ['simple mode', 'easy mode', 'assisted mode', 'simple screen', 'big buttons', 'bigger buttons', 'big text', 'bigger text', 'larger text', 'large text'],
    assisted_off: ['normal mode', 'standard mode', 'simple mode off', 'easy mode off', 'assisted mode off', 'leave simple mode', 'stop simple mode', 'stop easy mode', 'exit simple mode', 'smaller text', 'normal text'],
    slower: ['slow', 'slower', 'slowly', 'slow down', 'speak slowly', 'too fast', 'not so fast', 'dont fast'],
    faster: ['fast', 'faster', 'speed up', 'speak faster', 'quicker', 'quickly', 'too slow', 'hurry up'],
    normal_speed: ['normal speed', 'usual speed', 'regular speed', 'speak normally', 'normal voice', 'reset speed'],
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
    scan_label: ['స్కాన్*', 'లేబుల్ స్కాన్*', 'ప్యాకెట్ స్కాన్*', 'బార్కోడ్*', 'బార్కోడ్ స్కాన్*', 'ఆహారం గురించి', 'ఆహారం గురించి చెప్పు', 'దీని గురించి చెప్పు', 'ప్యాకెట్ గురించి*', 'ఇందులో ఏమి', 'ఇందులో ఏమి ఉంది', 'ఇందులో ఏముంది', 'ఏముంది', 'పదార్థాలు', 'లేబుల్ చూడు', 'ప్యాకెట్ చూడు'],
    type_label: ['టైప్*', 'లేబుల్ టైప్*', 'వచనం టైప్*', 'రాస్తాను', 'రాయాలి', 'లేబుల్ రాయాలి', 'కీబోర్డ్'],
    my_allergies: ['అలెర్జీ*', 'అలర్జీ*', 'ఎలర్జీ*', 'నా అలెర్జీ*', 'నా అలర్జీ*', 'అలెర్జీ* చేర్చు', 'అలెర్జీ* జాబితా', 'పడదు', 'పడవు'],
    language: ['భాష*', 'భాష మార్చు', 'భాష మార్చండి', 'భాషను మార్చు', 'వేరే భాష*', 'ఇంకో భాష*'],
    assisted_on: ['సహాయక విధానం*', 'సులభ విధానం*', 'సులభమైన విధానం*', 'సింపుల్ మోడ్*', 'ఈజీ మోడ్*', 'పెద్ద అక్షరాలు', 'పెద్ద బటన్లు'],
    assisted_off: ['సాధారణ విధానం*', 'మామూలు విధానం*', 'నార్మల్ మోడ్*', 'సహాయక విధానం* ఆపు', 'సహాయక విధానం* ఆపండి', 'సులభ విధానం* ఆపు', 'చిన్న అక్షరాలు'],
    slower: ['నెమ్మది*', 'నెమ్మదిగా మాట్లాడు', 'మెల్లగా', 'నిదానంగా', 'స్లోగా', 'చాలా వేగంగా', 'చాలా ఫాస్ట్*', 'nemmadiga'],
    faster: ['వేగంగా', 'వేగంగా మాట్లాడు', 'త్వరగా', 'తొందరగా', 'ఫాస్ట్*', 'స్పీడ్*', 'చాలా నెమ్మదిగా', 'veganga'],
    normal_speed: ['సాధారణ వేగం*', 'మామూలు వేగం*', 'సాధారణంగా మాట్లాడు', 'మామూలుగా మాట్లాడు', 'మామూలుగా', 'నార్మల్ స్పీడ్*'],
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
    scan_label: ['स्कैन', 'लेबल स्कैन', 'पैकेट स्कैन', 'बारकोड', 'बारकोड स्कैन', 'खाने में क्या', 'पैकेट में क्या', 'इसमें क्या', 'खाने बारे', 'खाने के बारे में', 'इसके बारे में', 'लेबल जाँचो', 'लेबल देखो', 'सामग्री'],
    type_label: ['टाइप', 'लेबल टाइप', 'पाठ टाइप', 'लिखना', 'लिखकर', 'लेबल लिख*', 'कीबोर्ड'],
    my_allergies: ['एलर्जी*', 'मेरी एलर्जी', 'एलर्जी जोड़*', 'एलर्जी सूची', 'एलर्जिक', 'अलर्जी'],
    language: ['भाषा', 'भाषा बदलो', 'भाषा बदलें', 'दूसरी भाषा', 'भाषा चुनें'],
    assisted_on: ['सहायता मोड', 'आसान मोड', 'सरल मोड', 'सिंपल मोड', 'ईज़ी मोड', 'बड़े अक्षर', 'बड़े बटन'],
    assisted_off: ['सामान्य मोड', 'साधारण मोड', 'नॉर्मल मोड', 'सहायता मोड बंद', 'आसान मोड बंद', 'सरल मोड बंद', 'छोटे अक्षर', 'सामान्य अक्षर'],
    slower: ['धीरे', 'धीरे बोलो', 'धीमे', 'धीमा', 'धीमी', 'आहिस्ता', 'बहुत तेज़', 'dheere'],
    faster: ['तेज़', 'तेज़ बोलो', 'तेज़ी', 'जल्दी', 'जल्दी बोलो', 'बहुत धीरे', 'बहुत धीमा', 'tez', 'jaldi'],
    normal_speed: ['सामान्य गति', 'साधारण गति', 'नॉर्मल स्पीड', 'सामान्य रफ़्तार', 'सामान्य बोलो', 'आम गति'],
  },
}

// Polite and connecting words. Outside a keyword set they never count against a match.
const fillers = new Set(normalize(`please the a an to me my i you can could would want will do does is are it its this that in of for on at and am have has with
  go now show tell take screen page app foodwise hey sir madam
  దయచేసి నాకు నన్ను నేను నువ్వు మీరు ఈ ఇది ఇందులో దీనికి దీని ఆహారం పేజీ పేజీకి వెళ్లు వెళ్లండి వెళ్దాం తీసుకెళ్లు చేయి చేయండి చెయ్యి ఉందా ఉంది ఇప్పుడు కొంచెం ఒకసారి మరియు నేనూ
  कृपया मुझे मैं मुझको आप आपने यह ये इस इसके इसकी इसका है हैं था का की के को पर में से तो पेज जाओ जाएं जाना जाइए चलो चलें चलिए ले करो करें कीजिए दीजिए खाना अब ज़रा हो गया गई और मेरे थोड़ा`).split(' '))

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

// Rules that are one form of a wider intent.
const forms = {
  slower: ['speech_speed', { speed: 'slower' }], faster: ['speech_speed', { speed: 'faster' }],
  normal_speed: ['speech_speed', { speed: 'normal' }],
  assisted_on: ['assisted_mode', { on: true }], assisted_off: ['assisted_mode', { on: false }],
  language: ['change_language', {}],
}

// "Remove peanut allergy" and "I am not allergic to milk" must never add anything.
const removeWords = ['not', 'no', 'dont', 'remove', 'delete', 'clear', 'తీసివేయి', 'తీసివేయండి', 'తీసేయ్*', 'తీసేయి', 'తొలగించ*', 'లేదు', 'లేవు', 'వద్దు',
  'हटा*', 'निकाल*', 'नहीं', 'मत'].flatMap(toWords)

const rules = Object.fromEntries(Object.entries(keywords).map(([lang, intents]) => [lang,
  Object.entries(intents).map(([intent, sets]) => [intent, sets.map(toWords)])]))

// Words in named are slots. They are no reason to doubt a match.
function bestSet(tokens, sets, named) {
  let best = { words: 0, share: 0 }
  for (const set of sets) {
    const used = new Set()
    for (const word of set) {
      const place = tokens.findIndex((token, index) => !used.has(index) && wordMatches(token, word))
      if (place < 0) break
      used.add(place)
    }
    if (used.size < set.length || used.size <= best.words) continue
    const counted = tokens.filter((token, index) => used.has(index) || !(fillers.has(token) || orWords.has(token) || named.has(index)))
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
  const languages = findLanguages(tokens)
  const allergens = findAllergens(tokens)
  const named = new Set([...languages.used, ...allergens.used])
  const found = rules[lang].map(([rule, sets]) => {
    const [intent, slots] = forms[rule] ?? [rule, {}]
    return { intent, slots, ...bestSet(tokens, sets, named) }
  }).filter(({ intent, words, share }) => words && share >= leastShare(intent))

  // The name of a language is enough: "Telugu", "say it in Telugu".
  const rest = tokens.filter((token, index) => !languages.used.has(index) && !fillers.has(token) && !orWords.has(token))
  const known = found.find(({ intent }) => intent === 'change_language')
  if (languages.keys.length && !known && rest.length <= 2) {
    found.push({ intent: 'change_language', slots: {}, words: 1, share: 1 / (1 + rest.length) })
  }
  return found.map(match => {
    if (match.intent === 'change_language' && languages.keys.length === 1) return { ...match, slots: { language: languages.keys[0] } }
    if (match.intent !== 'my_allergies' || !allergens.keys.length) return match
    return tokens.some(token => removeWords.some(word => wordMatches(token, word))) ? match : { ...match, slots: { allergens: allergens.keys } }
  }).sort((a, b) => b.words - a.words)
}

const option = ({ intent, slots }) => ({ intent, slots })
const same = (one, two) => one.intent === two.intent && JSON.stringify(one.slots) === JSON.stringify(two.slots)

// Returns { intent, slots, confidence }, or { intent: 'unclear', options } with two matches or none.
// The app language is tried first. The others follow, because people mix languages.
export function matchIntent(transcript, lang) {
  const tokens = normalize(transcript).split(' ').filter(Boolean)
  const number = spokenNumber(tokens)
  if (number) return { intent: 'number', slots: { number }, confidence: 1 }
  // "Home or back" names two intents, even though "back home" is one.
  const or = tokens.findIndex(token => orWords.has(token))
  if (or > 0) {
    const sides = [tokens.slice(0, or), tokens.slice(or + 1)].map(side => matchIntent(side.join(' '), lang))
    if (sides.every(({ intent }) => choosable(intent)) && !same(...sides)) return { intent: 'unclear', options: sides.map(option) }
  }
  for (const language of [lang, ...Object.keys(rules).filter(other => other !== lang)]) {
    const [first, second] = matchIn(tokens, language)
    if (!first) continue
    if (first.words !== second?.words) return { ...option(first), confidence: first.share }
    const options = [first, second].map(option)
    return { intent: 'unclear', options: options.every(({ intent }) => choosable(intent)) ? options : [] }
  }
  return { intent: 'unclear', options: [] }
}
