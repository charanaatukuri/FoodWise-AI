import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchIntent, normalize } from '../src/voice/intents.js'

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

test('two equally likely intents are offered as a choice', () => {
  assert.deepEqual(matchIntent('home or back', 'en'), { intent: 'unclear', options: ['go_home', 'go_back'] })
  assert.deepEqual(matchIntent('back or home', 'en').options, ['go_back', 'go_home'])
  assert.deepEqual(matchIntent('హోమ్ లేదా వెనక్కి', 'te').options, ['go_home', 'go_back'])
  assert.deepEqual(matchIntent('रुको या मदद', 'hi').options, ['stop', 'help'])
  assert.equal(matchIntent('is it fresh or spoiled', 'en').intent, 'check_freshness')
  assert.deepEqual(matchIntent('yes no', 'en'), { intent: 'unclear', options: [] })
})

test('unrelated speech is unclear', () => {
  for (const [sentence, language] of [
    ["what's the weather", 'en'], ['', 'en'], ['?!', 'en'], ['play some music', 'en'],
    ['no sugar in this', 'en'], ['I stopped at my brother’s home yesterday to watch a film', 'en'],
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
