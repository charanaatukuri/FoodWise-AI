import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allergyChoices } from '../src/personalCheck.js'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'
import { matchIntent } from '../src/voice/intents.js'
import { normalize } from '../src/voice/words.js'

const phrases = {
  go_home: {
    en: ['Go home.', 'home', 'main page', 'Take me to the home page please', 'go back home', 'show the main menu'],
    te: ['హోమ్‌కి వెళ్ళు', 'హోమ్', 'హోమ్ పేజీకి వెళ్లండి', 'మొదటి పేజీ', 'ఇంటికి వెళ్ళు', 'ముఖ్య పేజీకి వెళ్ళు'],
    hi: ['होम पर जाओ', 'होम', 'मुख्य पेज', 'घर चलो', 'होम पेज पर वापस जाओ', 'पहले पेज पर जाएँ'],
  },
  go_back: {
    en: ['Go back', 'back', 'previous', 'previous page please', 'return', 'take me back'],
    te: ['వెనక్కి వెళ్ళు', 'వెనక్కి', 'వెనుకకు వెళ్ళండి', 'మునుపటి పేజీ', 'బ్యాక్', 'తిరిగి వెళ్ళు'],
    hi: ['पीछे जाओ', 'वापस', 'वापस जाओ', 'पिछला पेज', 'पिछले पेज पर जाओ', 'बैक'],
  },
  help: {
    en: ['What can I say?', 'help', 'help me', 'what can I ask', 'how do I use this', 'what should I say'],
    te: ['నేను ఏం చెప్పగలను?', 'సహాయం', 'హెల్ప్', 'ఏమి చెప్పాలి', 'ఏం అడగాలి', 'ఇది ఎలా వాడాలి'],
    hi: ['मैं क्या बोल सकती हूँ?', 'मदद', 'सहायता चाहिए', 'हेल्प', 'क्या बोलूं', 'इसे कैसे इस्तेमाल करें'],
  },
  stop: {
    en: ['Stop!', 'quiet', 'be quiet', 'stop talking', 'enough', 'silence please'],
    te: ['ఆపు', 'ఆపండి', 'చాలు', 'ఆగు', 'నిశ్శబ్దం', 'మాట్లాడకు'],
    hi: ['रुको', 'चुप', 'बंद करो', 'बस', 'रुक जाओ', 'मत बोलो'],
  },
  repeat: {
    en: ['Say that again', 'repeat', 'once more', 'what did you say?', 'again please', 'one more time'],
    te: ['మళ్ళీ చెప్పు', 'మళ్లీ', 'మరోసారి చెప్పండి', 'ఏం చెప్పావు?', 'తిరిగి చెప్పు', 'ఇంకోసారి'],
    hi: ['फिर से बोलो', 'दोबारा', 'आपने क्या कहा?', 'एक बार और', 'दोहराओ', 'फिर से बताओ'],
  },
  continue: {
    en: ['Continue', 'next', 'go on', 'next step', 'carry on', 'go ahead'],
    te: ['కొనసాగించు', 'తర్వాత', 'ముందుకు వెళ్ళు', 'తదుపరి', 'కంటిన్యూ', 'నెక్స్ట్'],
    hi: ['आगे बढ़ो', 'आगे', 'जारी रखें', 'अगला', 'अगला कदम', 'नेक्स्ट'],
  },
  yes: {
    en: ['Yes', 'yes please', 'ok', 'okay', 'yeah', 'sure'],
    te: ['అవును', 'సరే', 'హా', 'ఓకే', 'అలాగే', 'కావాలి'],
    hi: ['हाँ', 'हां', 'जी हाँ', 'ठीक है', 'जी', 'ओके'],
  },
  no: {
    en: ['No', 'no thanks', 'no thank you', 'nope', 'not now', "I don't want it"],
    te: ['వద్దు', 'లేదు', 'కాదు', 'ఇప్పుడు వద్దు', 'అక్కర్లేదు', 'నో'],
    hi: ['नहीं', 'जी नहीं', 'अभी नहीं', 'नहीं चाहिए', 'ना', 'रहने दो'],
  },
  check_freshness: {
    en: ['Is this food fresh?', 'fresh?', 'is it still good', 'is this spoiled', 'has it gone bad', 'check freshness'],
    te: ['ఇది తాజాగా ఉందా?', 'తాజాగా ఉందా', 'ఇది పాడైందా', 'ఇది ఫ్రెష్‌గా ఉందా', 'చెడిపోయిందా', 'తాజాదనం'],
    hi: ['क्या यह खाना ताज़ा है?', 'ताजा है', 'यह खराब है क्या', 'ताज़गी जाँचें', 'सड़ा हुआ', 'क्या यह बासी है'],
  },
  expiry_date: {
    en: ['Expiry date', 'expiry?', 'has it expired', 'when does it expire', 'best before', 'use by date'],
    te: ['గడువు తేదీ', 'గడువు?', 'తేదీ చెప్పు', 'ఎక్స్‌పైరీ డేట్', 'ఎప్పటి వరకు వాడాలి', 'ఎక్స్‌పైరీ'],
    hi: ['समाप्ति तिथि', 'एक्सपायरी डेट', 'तारीख बताओ', 'कब तक खा सकते हैं', 'एक्सपायरी', 'क्या यह एक्सपायर हो गया'],
  },
  alternatives: {
    en: ['What can I eat instead?', 'instead?', 'something healthier', 'is there an alternative', 'a better option', 'show other option'],
    te: ['దీనికి బదులుగా ఏమి తినాలి?', 'బదులుగా', 'ప్రత్యామ్నాయం', 'వేరే ఏం తినాలి', 'ఇంకేమి తినొచ్చు', 'దీని బదులు ఏం తినాలి'],
    hi: ['इसके बदले क्या खाऊँ?', 'विकल्प', 'इसकी जगह क्या खाएँ', 'और क्या खा सकते हैं', 'इसके बजाय', 'दूसरा क्या खाऊं'],
  },
  scan_label: {
    en: ['What is in this food?', 'scan the packet', 'scan', "what's in this packet", 'tell me about this food', 'scan this label'],
    te: ['ఈ ఆహారం గురించి చెప్పు.', 'ప్యాకెట్ స్కాన్ చేయి', 'స్కాన్', 'ఇందులో ఏముంది', 'ఇందులో ఏం ఉంది', 'లేబుల్ స్కాన్ చేయండి'],
    hi: ['इस खाने में क्या है?', 'पैकेट स्कैन करो', 'स्कैन', 'इसमें क्या है', 'इस खाने के बारे में बताओ', 'लेबल स्कैन करें'],
  },
  read_results: {
    en: ['Read the results.', 'read it', 'results', 'tell me the result', 'read aloud', 'summary please'],
    te: ['ఫలితాలు చదువు', 'ఫలితం చెప్పు', 'చదివి వినిపించు', 'ఫలితాలు వినిపించు', 'సారాంశం', 'రిజల్ట్ చెప్పు'],
    hi: ['परिणाम पढ़ो', 'नतीजे बताओ', 'पढ़कर सुनाओ', 'परिणाम', 'सारांश', 'रिज़ल्ट बताओ'],
  },
  read_details: {
    en: ['More details', 'details', 'tell me more', 'read the details', 'full details please', 'I want to know more'],
    te: ['వివరాలు', 'మరిన్ని వివరాలు', 'వివరంగా చెప్పు', 'పూర్తి వివరాలు చెప్పు', 'ఇంకా చెప్పు', 'డీటెయిల్స్'],
    hi: ['विस्तार से बताओ', 'पूरी जानकारी', 'और बताओ', 'विवरण', 'ज़्यादा जानकारी', 'डिटेल्स'],
  },
  ask_nutrient: {
    en: ['How much sugar is in this packet?', 'sugar?', 'how much salt', 'how many calories', 'is there trans fat in this', 'too much salt?'],
    te: ['ఇందులో ఎంత చక్కెర ఉంది?', 'చక్కెర?', 'ఉప్పు ఎంత', 'ఎన్ని క్యాలరీలు', 'కొవ్వు ఎంత ఉంది', 'పంచదార ఎక్కువ ఉందా'],
    hi: ['इसमें कितनी चीनी है?', 'चीनी?', 'नमक कितना है', 'कितनी कैलोरी', 'इस पैकेट में वसा कितनी है', 'शक्कर ज़्यादा है क्या'],
  },
  too_much: {
    en: ['How many can I eat?', 'is it too much', 'how much can I eat', 'daily limit', 'how many packets can I eat', 'can I eat the whole packet'],
    te: ['నేను ఎన్ని తినవచ్చు', 'ఎంత తినొచ్చు', 'ఇది ఎక్కువా', 'ఎన్ని ప్యాకెట్లు తినవచ్చు', 'రోజుకు ఎంత తినాలి', 'పరిమితి ఎంత'],
    hi: ['मैं कितने खा सकता हूँ', 'कितना खाऊँ', 'क्या यह ज़्यादा है', 'कितने पैकेट खा सकते हैं', 'रोज़ कितना खाना चाहिए', 'इसकी सीमा'],
  },
  allergens: {
    en: ['Does it have nuts?', 'nuts?', 'any allergens', 'is there milk in this', 'does this contain wheat', 'allergy warning'],
    te: ['ఇందులో అలెర్జీ కారకాలు ఉన్నాయా', 'ఇందులో పాలు ఉన్నాయా', 'వేరుశెనగ ఉందా', 'నట్స్?', 'అలెర్జీ హెచ్చరిక', 'గోధుమ ఉందా'],
    hi: ['एलर्जी कारक बताओ', 'क्या इसमें दूध है', 'इसमें मूंगफली है क्या', 'नट्स?', 'एलर्जी की चेतावनी', 'गेहूं है क्या'],
  },
  scan_barcode: {
    en: ['Scan the barcode', 'barcode', 'read the barcode', 'use the barcode', 'open the barcode camera', 'bar code'],
    te: ['బార్‌కోడ్ స్కాన్ చేయి', 'బార్‌కోడ్', 'బార్ కోడ్', 'బార్‌కోడ్‌ను స్కాన్ చేయండి', 'బార్‌కోడ్ చదువు', 'బార్ కోడ్ స్కాన్'],
    hi: ['बारकोड स्कैन करो', 'बारकोड', 'बार कोड', 'बारकोड पढ़ो', 'बार कोड स्कैन करें', 'बारकोड स्कैन'],
  },
  take_photo: {
    en: ['Take the photo', 'photo', 'take a picture', 'open the camera', 'camera', 'add a photo'],
    te: ['ఫోటో తీయి', 'ఫోటో', 'ఫోటో తీయండి', 'కెమెరా', 'కెమెరా తెరువు', 'ఫొటో తీస్తాను'],
    hi: ['फ़ोटो लो', 'फोटो', 'फ़ोटो खींचो', 'कैमरा खोलो', 'कैमरा', 'तस्वीर लो'],
  },
  retake: {
    en: ['Try again', 'retake', 'take another photo', 'take the photo again', 'a new photo', 'retake the photo'],
    te: ['మరో ఫోటో తీయి', 'మళ్లీ ఫోటో తీయండి', 'మళ్ళీ ప్రయత్నించు', 'ఇంకో ఫోటో', 'మళ్లీ తీయి', 'కొత్త ఫోటో'],
    hi: ['दूसरी फ़ोटो लो', 'फिर से फ़ोटो लो', 'फिर से कोशिश करो', 'नई फोटो', 'दोबारा फ़ोटो लो', 'दोबारा कोशिश करें'],
  },
  rotate: {
    en: ['Rotate', 'rotate the photo', 'turn the photo', 'turn it left', 'rotate right', 'it is sideways'],
    te: ['తిప్పు', 'ఫోటోను తిప్పు', 'ఫోటో తిప్పండి', 'ఎడమకు తిప్పు', 'కుడికి తిప్పు', 'రొటేట్ చేయి'],
    hi: ['घुमाओ', 'फ़ोटो घुमाओ', 'फ़ोटो घुमाएँ', 'बाएँ घुमाओ', 'दाएँ घुमाओ', 'रोटेट करो'],
  },
  compare: {
    en: ['Compare these foods.', 'compare', 'compare with another packet', 'compare the packets', 'which is better', 'comparison'],
    te: ['మరో ప్యాకెట్‌తో పోల్చు', 'పోల్చు', 'పోల్చండి', 'ఈ రెండు ప్యాకెట్లను పోల్చు', 'పోలిక', 'కంపేర్ చేయి'],
    hi: ['दूसरे पैकेट से तुलना करो', 'तुलना', 'तुलना करें', 'दोनों पैकेट की तुलना', 'मुकाबला', 'कंपेयर करो'],
  },
  voice_settings: {
    en: ['Voice settings', 'settings', 'open the settings', 'show me the settings', 'change the settings', 'voice options'],
    te: ['వాయిస్ సెట్టింగ్‌లు', 'సెట్టింగ్స్', 'సెట్టింగ్‌లు తెరువు', 'సెట్టింగ్‌లను చూపించు', 'సెట్టింగ్‌లు మార్చు', 'సెట్టింగ్‌లు తెరవండి'],
    hi: ['आवाज़ की सेटिंग', 'सेटिंग', 'सेटिंग्स खोलो', 'सेटिंग दिखाओ', 'सेटिंग बदलो', 'वॉइस सेटिंग'],
  },
  is_harmful: {
    en: ['Is this harmful?', 'Can I eat this?', 'is this food harmful to eat', 'is it bad for me', 'is it dangerous', 'is it okay to eat', 'should I eat this', 'is this safe'],
    te: ['ఇది తినవచ్చా?', 'ఇది హానికరమా?', 'నేను దీన్ని తినొచ్చా', 'ఇది ప్రమాదకరమా', 'ఈ ఆహారం హానికరమా', 'ఇది తినకూడదా'],
    hi: ['क्या यह नुकसानदायक है?', 'क्या मैं इसे खा सकता हूँ?', 'क्या मैं यह खा सकती हूँ', 'क्या यह हानिकारक है', 'क्या यह खतरनाक है', 'क्या यह खाने लायक है'],
  },
  type_label: {
    en: ['Type the label', 'type', 'I want to type', 'enter the text', 'type the ingredients', 'use the keyboard'],
    te: ['లేబుల్ టైప్ చేయాలి', 'టైప్', 'నేను టైప్ చేస్తాను', 'లేబుల్ వచనాన్ని టైప్ చేయండి', 'కీబోర్డ్', 'నేను రాస్తాను'],
    hi: ['लेबल टाइप करना है', 'टाइप', 'मैं टाइप करूँगा', 'पाठ टाइप करें', 'लिखना है', 'लेबल लिखूंगी'],
  },
  my_allergies: {
    en: ['My allergies', 'allergy?', 'show my allergies', 'add peanut allergy', 'I am allergic to milk and eggs', 'allergy list'],
    te: ['నా అలెర్జీలు', 'అలెర్జీ', 'పాల అలెర్జీ చేర్చు', 'నాకు వేరుశెనగ పడదు', 'నాకు గుడ్డు అలర్జీ ఉంది', 'ఎలర్జీ జాబితా'],
    hi: ['मेरी एलर्जी', 'एलर्जी', 'दूध की एलर्जी जोड़ो', 'मुझे मूंगफली से एलर्जी है', 'एलर्जी दिखाओ', 'एलर्जी सूची'],
  },
  change_language: {
    en: ['Speak in Telugu', 'Hindi', 'change the language', 'switch to English', 'tell me in Hindi', 'another language please'],
    te: ['నాకు తెలుగులో చెప్పు.', 'హిందీ', 'భాష మార్చు', 'ఇంగ్లీష్‌లో మాట్లాడు', 'వేరే భాష', 'హిందీలో చెప్పండి'],
    hi: ['हिन्दी में बोलो', 'तेलुगु', 'भाषा बदलो', 'अंग्रेज़ी में बताओ', 'दूसरी भाषा', 'हिंदी'],
  },
  assisted_mode: {
    en: ['Simple mode', 'easy mode', 'turn on assisted mode', 'bigger text', 'normal mode', 'turn off simple mode'],
    te: ['సులభ విధానం', 'సహాయక విధానం', 'సింపుల్ మోడ్', 'పెద్ద అక్షరాలు', 'సాధారణ విధానం', 'సహాయక విధానం ఆపు'],
    hi: ['आसान मोड', 'सहायता मोड', 'सरल मोड', 'बड़े अक्षर', 'सामान्य मोड', 'आसान मोड बंद करो'],
  },
  speech_speed: {
    en: ['Slower', 'faster', 'slow down please', 'speak faster', 'you are too fast', 'normal speed'],
    te: ['నెమ్మదిగా మాట్లాడు', 'వేగంగా', 'మెల్లగా చెప్పు', 'త్వరగా చెప్పు', 'చాలా వేగంగా ఉంది', 'సాధారణ వేగం'],
    hi: ['धीरे बोलो', 'तेज़ बोलो', 'थोड़ा धीरे', 'जल्दी बोलो', 'बहुत तेज़ है', 'सामान्य गति'],
  },
}

test('every intent has six or more phrasings in every language', () => {
  for (const [intent, languages] of Object.entries(phrases)) {
    for (const [language, sentences] of Object.entries(languages)) {
      assert.ok(sentences.length >= 6, `${intent} ${language}`)
      for (const sentence of sentences) {
        assert.equal(matchIntent(sentence, language).intent, intent, `${language}: ${sentence}`)
      }
    }
  }
})

test('a phrase in another language, or in English letters, still works', () => {
  assert.equal(matchIntent('go home', 'te').intent, 'go_home')
  assert.equal(matchIntent('venakki vellu', 'en').intent, 'go_back')
  assert.equal(matchIntent('వెనక్కి', 'hi').intent, 'go_back')
  assert.equal(matchIntent('phir se', 'en').intent, 'repeat')
})

const names = (text, language) => matchIntent(text, language).options.map(({ intent }) => intent)

test('two equally likely intents are offered as a choice', () => {
  assert.deepEqual(matchIntent('home or back', 'en'), { intent: 'unclear', options: [{ intent: 'go_home', slots: {} }, { intent: 'go_back', slots: {} }] })
  assert.deepEqual(names('back or home', 'en'), ['go_back', 'go_home'])
  assert.deepEqual(names('హోమ్ లేదా వెనక్కి', 'te'), ['go_home', 'go_back'])
  assert.deepEqual(names('रुको या मदद', 'hi'), ['stop', 'help'])
  assert.equal(matchIntent('is it fresh or spoiled', 'en').intent, 'check_freshness')
  assert.deepEqual(matchIntent('yes no', 'en'), { intent: 'unclear', options: [] })
})

test('unrelated speech is unclear', () => {
  for (const [sentence, language] of [
    ["what's the weather", 'en'], ['', 'en'], ['?!', 'en'], ['play some music', 'en'],
    ['I bought sugar and fish at the market', 'en'], ['I stopped at my brother’s home yesterday to watch a film', 'en'],
    ['ఈ రోజు వాతావరణం ఎలా ఉంది', 'te'], ['आज मौसम कैसा है', 'hi'],
  ]) assert.deepEqual(matchIntent(sentence, language), { intent: 'unclear', options: [] }, sentence)
})

test('numbers are read as words and digits', () => {
  const said = {
    1: ['one', '1', 'number one', 'ఒకటి', 'एक', '१'], 2: ['two', 'second', 'రెండు', '౨', 'दो', 'नंबर दो'],
    3: ['three', 'మూడు', 'तीन'], 4: ['four', 'నాలుగు', 'चार'],
  }
  for (const [number, words] of Object.entries(said)) for (const word of words) {
    assert.deepEqual(matchIntent(word, 'en'), { intent: 'number', slots: { number: Number(number) }, confidence: 1 }, word)
  }
})

test('spelling variants become one form', () => {
  assert.equal(normalize('మళ్ళీ'), normalize('మళ్లీ'))
  assert.equal(normalize('हाँ, ताज़ा!'), normalize('हां ताजा'))
  assert.equal(normalize('హోమ్‌కి'), 'హోమ్కి')
})

test('a language is heard by its name in any language', () => {
  const heard = { en: ['speak in English', 'ఇంగ్లీష్‌లో మాట్లాడు', 'अंग्रेज़ी में बोलो'], te: ['Telugu', 'నాకు తెలుగులో చెప్పు', 'तेलुगु में बोलो'],
    hi: ['Hindi', 'హిందీలో చెప్పు', 'हिन्दी', 'हिंदी में बताओ'] }
  for (const [language, sentences] of Object.entries(heard)) for (const sentence of sentences) for (const app of ['en', 'te', 'hi']) {
    assert.deepEqual(matchIntent(sentence, app).slots, { language }, `${app}: ${sentence}`)
  }
  assert.deepEqual(matchIntent('change language', 'en').slots, {})
  assert.deepEqual(matchIntent('Telugu or Hindi', 'en').options.map(({ slots }) => slots.language), ['te', 'hi'])
})

test('every allergen on the allergy page is heard by the name shown there', () => {
  const allergy = { en: 'allergy', te: 'అలెర్జీ', hi: 'एलर्जी' }
  for (const [language, word] of Object.entries(allergy)) for (const key of allergyChoices) {
    const sentence = `${textAnalysisLocale(language)[key]} ${word}`
    const { intent, slots } = matchIntent(sentence, language)
    assert.equal(intent, 'my_allergies', sentence)
    assert.ok(slots.allergens?.includes(key), sentence)
    if (!['crustacean', 'mollusc'].includes(key)) assert.deepEqual(slots.allergens, [key], sentence)
  }
})

test('allergens are kept apart, and a removal never adds one', () => {
  const heard = sentence => matchIntent(sentence, 'en').slots.allergens
  assert.deepEqual(heard('I am allergic to milk and eggs'), ['milk', 'egg'])
  assert.deepEqual(heard('tree nut allergy'), ['tree_nuts'])
  assert.deepEqual(heard('peanut allergy'), ['peanut'])
  assert.deepEqual(heard('nut allergy'), ['peanut', 'tree_nuts'])
  for (const [sentence, language] of [['remove peanut allergy', 'en'], ['I am not allergic to milk', 'en'],
    ['పాల అలెర్జీ తీసివేయి', 'te'], ['मुझे दूध से एलर्जी नहीं है', 'hi']]) {
    const { intent, slots } = matchIntent(sentence, language)
    assert.deepEqual([intent, slots], ['my_allergies', {}], sentence)
  }
})

test('speed and mode know their direction', () => {
  for (const [sentence, language, speed] of [['too fast', 'en', 'slower'], ['too slow', 'en', 'faster'], ['normal speed', 'en', 'normal'],
    ['నెమ్మదిగా', 'te', 'slower'], ['చాలా వేగంగా ఉంది', 'te', 'slower'], ['बहुत तेज़ है', 'hi', 'slower'], ['तेज़', 'hi', 'faster']]) {
    assert.deepEqual(matchIntent(sentence, language).slots, { speed }, sentence)
  }
  for (const [sentence, language, on] of [['easy mode', 'en', true], ['turn off easy mode', 'en', false], ['stop simple mode', 'en', false],
    ['సహాయక విధానం ఆపు', 'te', false], ['आसान मोड बंद करो', 'hi', false]]) {
    assert.deepEqual(matchIntent(sentence, language).slots, { on }, sentence)
  }
})

test('nutrients are heard by any of their names', () => {
  const heard = { sugars: ['sugar', 'chakkera entha', 'cheeni', 'చక్కెర', 'शक्कर'], added_sugars: ['added sugar', 'జోడించిన చక్కెర', 'मिलाई गई चीनी'],
    salt: ['how much sodium', 'ఉప్పు', 'नमक'], fat: ['fat', 'కొవ్వు', 'वसा'], saturated_fat: ['saturated fat', 'సంతృప్త కొవ్వు', 'संतृप्त वसा'],
    trans_fat: ['trans fat', 'ట్రాన్స్ కొవ్వు', 'ट्रांस वसा'], energy: ['calories', 'energy', 'శక్తి', 'कैलोरी'] }
  for (const [nutrient, sentences] of Object.entries(heard)) for (const sentence of sentences) for (const app of ['en', 'te', 'hi']) {
    const { intent, slots } = matchIntent(sentence, app)
    assert.deepEqual([intent, slots], ['ask_nutrient', { nutrients: [nutrient] }], `${app}: ${sentence}`)
  }
  assert.deepEqual(matchIntent('how much sugar and salt', 'en').slots, { nutrients: ['sugars', 'salt'] })
})

test('an allergen question is not a request to save an allergy', () => {
  assert.deepEqual(matchIntent('does it have nuts', 'en').slots, { allergens: ['peanut', 'tree_nuts'] })
  assert.equal(matchIntent('add milk', 'en').intent, 'my_allergies')
  for (const app of ['en', 'te', 'hi']) assert.equal(matchIntent('milk allergy', app).intent, 'my_allergies', app)
  assert.equal(matchIntent('is the milk fresh', 'en').intent, 'check_freshness')
  assert.deepEqual(matchIntent('what is in this food', 'en').slots, { about: true })
})

test('reading the label is the next step, and reading the results is not', () => {
  for (const [sentence, language] of [['read the label', 'en'], ['లేబుల్‌ను చదువు', 'te'], ['लेबल पढ़ो', 'hi']]) {
    assert.equal(matchIntent(sentence, language).intent, 'continue', sentence)
  }
  assert.deepEqual(matchIntent('turn it left', 'en').slots, { side: 'left' })
  assert.deepEqual(matchIntent('ఎడమకు తిప్పు', 'te').slots, { side: 'left' })
  assert.deepEqual(matchIntent('rotate', 'en').slots, {})
})

test('may I eat this, how many may I eat and what else may I eat are three questions', () => {
  for (const [sentence, language, intent] of [
    ['can I eat this', 'en', 'is_harmful'], ['how many can I eat', 'en', 'too_much'], ['can I eat the whole packet', 'en', 'too_much'], ['what can I eat instead', 'en', 'alternatives'],
    ['ఇది తినవచ్చా', 'te', 'is_harmful'], ['నేను ఎన్ని తినవచ్చు', 'te', 'too_much'], ['దీనికి బదులుగా ఏమి తినవచ్చు', 'te', 'alternatives'],
    ['क्या मैं इसे खा सकता हूँ', 'hi', 'is_harmful'], ['मैं कितने खा सकता हूँ', 'hi', 'too_much'], ['मैं कितना खा सकती हूँ', 'hi', 'too_much'], ['इसके बदले क्या खा सकता हूँ', 'hi', 'alternatives'],
  ]) assert.equal(matchIntent(sentence, language).intent, intent, sentence)
})
