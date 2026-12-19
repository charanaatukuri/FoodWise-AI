import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchHeard, matchIntent } from '../src/voice/intents.js'
import { soundOf } from '../src/voice/sounds.js'

// Telugu script, Telugu in English letters, Hindi in Devanagari, Hindi in English letters.
const spoken = {
  yes: [
    ['అవును', 'అవును.', 'అవునండి', 'అవునా?', 'సరే', 'సరి', 'హా', 'ఓకే'],
    ['avunu', 'aunu', 'avunandi', 'sare', 'sari', 'haa', 'ha', 'ok', 'okay', 'Avunu.'],
    ['हाँ', 'हां', 'जी हाँ', 'ठीक है', 'ओके', 'हाँ जी'],
    ['haan', 'haa', 'ha', 'haan ji', 'theek hai', 'thik hai', 'ok'],
  ],
  no: [
    ['కాదు', 'వద్దు', 'లేదు', 'వద్దండి', 'వద్దు.'],
    ['kaadu', 'kadu', 'vaddu', 'ledu', 'na', 'vaddandi', 'ippudu vaddu'],
    ['नहीं', 'ना', 'जी नहीं', 'नहीं।'],
    ['nahi', 'nahin', 'na', 'naa', 'ji nahi', 'abhi nahi'],
  ],
  go_home: [
    ['హోమ్ కి వెళ్ళు', 'హోమ్‌కి వెళ్ళు', 'హోమ్‌కివెళ్లు', 'హోం కి వెళ్లండి', 'ఇంటికి వెళ్ళు', 'ముఖ్య పేజీ', 'హోమ్'],
    ['home', 'homeki', 'homeki vellu', 'home ki vellu', 'homekivellu', 'home ki vellandi', 'intiki vellu', 'intiki po', 'mukhya page', 'mukhya pageki vellu', 'hom ki velu'],
    ['होम पर जाओ', 'घर चलो', 'मुख्य पेज', 'होम'],
    ['home', 'home jao', 'home par jao', 'home chalo', 'ghar chalo', 'mukhya page par jao'],
  ],
  go_back: [
    ['వెనక్కి వెళ్ళు', 'వెనక్కి', 'వెనక్కివెళ్లు', 'వెనుకకు'],
    ['venakki vellu', 'venakki', 'venaki vellu', 'venakkivellu', 'venakki po', 'venuka ki vellu', 'back vellu'],
    ['पीछे जाओ', 'वापस', 'वापस चलो'],
    ['peeche jao', 'piche jao', 'wapas jao', 'vapas', 'waapas chalo', 'back jao'],
  ],
  scan_label: [
    ['ప్యాకెట్ స్కాన్ చేయి', 'స్కాన్ చేయండి', 'స్కాన్‌చేయి', 'లేబుల్ స్కాన్'],
    ['scan cheyi', 'scan cheyyi', 'packet scan cheyyandi', 'label scan cheyi', 'skan chey'],
    ['पैकेट स्कैन करो', 'स्कैन करें'],
    ['scan karo', 'packet scan karo', 'label scan karo'],
  ],
  scan_barcode: [
    ['బార్‌కోడ్ స్కాన్ చేయి', 'బార్ కోడ్'],
    ['barcode scan cheyi', 'barcode', 'bar code scan cheyyandi'],
    ['बारकोड स्कैन करो'],
    ['barcode scan karo', 'bar code scan karo'],
  ],
  read_results: [
    ['ఫలితాలు చదువు', 'ఫలితం చెప్పు', 'ఫలితాలు వినిపించండి'],
    ['phalitalu chaduvu', 'falitalu chaduvu', 'phalitham cheppu', 'results chaduvu', 'result cheppu', 'chaduvu', 'phalitaalu vinipinchu'],
    ['परिणाम पढ़ो', 'नतीजे बताओ'],
    ['parinam padho', 'parinaam batao', 'natije batao', 'result padho', 'result sunao', 'padhkar sunao'],
  ],
  ask_nutrient: [
    ['చక్కెర ఎంత ఉంది', 'ఇందులో ఉప్పు ఎంత ఉంది', 'చక్కెరఎంత', 'ఉప్పు ఎక్కువ ఉందా'],
    ['chakkera entha undi', 'chakera enta', 'indulo uppu entha undi', 'uppu entha', 'sugar entha undi', 'salt entha', 'panchadara entha', 'uppu ekkuva unda', 'kovvu entha'],
    ['चीनी कितनी है', 'नमक कितना है'],
    ['cheeni kitni hai', 'chini kitni hai', 'isme kitni cheeni hai', 'namak kitna hai', 'sugar kitna hai', 'shakkar kitni hai', 'namak zyada hai kya'],
  ],
  is_harmful: [
    ['ఇది తినవచ్చా', 'నేను దీన్ని తినొచ్చా', 'ఇది హానికరమా'],
    ['idi tinavacha', 'idi tinavachha', 'tinocha', 'nenu idi tinocha', 'idi tinachha', 'idi haanikarama', 'idi hanikarama'],
    ['क्या मैं इसे खा सकता हूँ', 'क्या यह हानिकारक है'],
    ['kya main ise kha sakta hoon', 'kha sakti hu', 'kya main yeh kha sakte hain', 'yeh hanikarak hai', 'kya yeh nuksandayak hai'],
  ],
  too_much: [
    ['నేను ఎన్ని తినవచ్చు', 'ఎంత తినొచ్చు', 'ఇది ఎక్కువా'],
    ['nenu enni tinavachu', 'entha tinochu', 'idi ekkuva', 'enni packets tinavachu'],
    ['मैं कितना खा सकता हूँ', 'क्या यह ज़्यादा है'],
    ['main kitna kha sakta hoon', 'kitne packet kha sakte hain', 'yeh zyada hai kya'],
  ],
  compare: [
    ['మరో ప్యాకెట్‌తో పోల్చు', 'పోల్చండి'],
    ['polchu', 'polchandi', 'maro packet to polchu', 'compare cheyi', 'rendu packets polchu'],
    ['तुलना करो', 'दूसरे पैकेट से तुलना करो'],
    ['tulna karo', 'dusre packet se tulna karo', 'compare karo'],
  ],
  help: [
    ['సహాయం', 'నేను ఏం చెప్పగలను', 'ఏమి చెప్పాలి'],
    ['sahayam', 'sahaayam', 'sahayam cheyi', 'nenu em cheppagalanu', 'emi cheppali', 'help cheyyandi'],
    ['मदद करो', 'मैं क्या बोल सकता हूँ'],
    ['madad', 'madad karo', 'main kya bol sakta hoon', 'sahayata karo'],
  ],
  stop: [
    ['ఆపు', 'ఆపండి', 'ఆగు', 'చాలు'],
    ['aapu', 'apu', 'aapandi', 'apandi', 'aagu', 'chalu', 'chaalu'],
    ['रुको', 'बंद करो', 'चुप'],
    ['ruko', 'band karo', 'chup', 'bas', 'ruk jao', 'stop karo'],
  ],
  repeat: [
    ['మళ్ళీ చెప్పు', 'మళ్లీ చెప్పండి', 'మరోసారి'],
    ['malli cheppu', 'mali cheppu', 'mallee cheppandi', 'malli', 'marosari cheppu', 'inkosari cheppu', 'mallicheppu'],
    ['फिर से बोलो', 'दोबारा बोलो'],
    ['phir se bolo', 'fir se bolo', 'dobara bolo', 'dubara', 'ek baar aur'],
  ],
  change_language: [
    ['భాష మార్చు', 'తెలుగులో చెప్పు', 'హిందీలో మాట్లాడు'],
    ['bhasha marchu', 'basha marchu', 'bhaasha maarchandi', 'telugulo cheppu', 'telugu lo matladu', 'english lo cheppu'],
    ['भाषा बदलो', 'हिंदी में बोलो'],
    ['bhasha badlo', 'bhaasha badlo', 'hindi mein bolo', 'telugu mein batao'],
  ],
  continue: [
    ['కొనసాగించు', 'లేబుల్ చదువు', 'ముందుకు వెళ్ళు'],
    ['konasaginchu', 'konasaaginchandi', 'label chaduvu', 'munduku vellu', 'tarvata'],
    ['आगे बढ़ो', 'लेबल पढ़ो'],
    ['aage badho', 'aage', 'label padho', 'jaari rakho'],
  ],
  my_allergies: [
    ['నా అలెర్జీలు', 'నాకు పాలు పడదు'],
    ['naa allergylu', 'na allergy', 'naku palu padadu', 'naa alerjeelu', 'milk allergy cherchu'],
    ['मेरी एलर्जी'],
    ['meri allergy', 'mujhe doodh se allergy hai', 'meri elarji'],
  ],
  take_photo: [
    ['ఫోటో తీయి'], ['photo teeyi', 'photo tiyyi', 'camera teruvu', 'foto teeyandi'],
    ['फ़ोटो लो'], ['photo lo', 'photo khincho', 'camera kholo', 'tasveer lo'],
  ],
  expiry_date: [
    ['గడువు తేదీ'], ['gaduvu tedi', 'gaduvu theedi cheppu', 'expiry date cheppu'],
    ['तारीख बताओ'], ['tarikh batao', 'expiry date batao', 'kab tak kha sakte hain'],
  ],
}

for (const [intent, [telugu, teluguLetters, hindi, hindiLetters]] of Object.entries(spoken)) {
  test(`heard in both scripts: ${intent}`, () => {
    const groups = [['te', telugu], ['te', teluguLetters], ['hi', hindi], ['hi', hindiLetters]]
    for (const [language, sentences] of groups) for (const sentence of sentences) {
      assert.equal(matchIntent(sentence, language).intent, intent, `${language}: ${sentence}`)
    }
  })
}

test('names of nutrients, allergens and languages are kept in English letters', () => {
  assert.deepEqual(matchIntent('chakkera entha undi', 'te').slots, { nutrients: ['sugars'] })
  assert.deepEqual(matchIntent('namak kitna hai', 'hi').slots, { nutrients: ['salt'] })
  assert.deepEqual(matchIntent('naku palu padadu', 'te').slots, { allergens: ['milk'] })
  assert.deepEqual(matchIntent('telugulo cheppu', 'hi').slots, { language: 'te' })
  // Saying that there is no allergy must never add one.
  for (const [sentence, language] of [['naku palu allergy ledu', 'te'], ['mujhe doodh se allergy nahi hai', 'hi'], ['palu allergy teeseyi', 'te']]) {
    const { intent, slots } = matchIntent(sentence, language)
    assert.ok(intent !== 'my_allergies' || !slots.allergens, sentence)
  }
})

test('numbers are heard in English letters', () => {
  for (const [word, number] of [['okati', 1], ['rendu', 2], ['moodu', 3], ['nalugu', 4], ['ek', 1], ['do', 2], ['teen', 3], ['chaar', 4]]) {
    assert.deepEqual(matchIntent(word, 'te').slots, { number }, word)
  }
})

test('a longer yes or no counts only after a question', () => {
  for (const [sentence, language, intent] of [['అవును చెప్పు', 'te', 'yes'], ['avunu chadavandi please', 'te', 'yes'], ['हाँ बताओ', 'hi', 'yes'], ['haan kar do', 'hi', 'yes'],
    ['వద్దు ఇప్పుడు కాదు', 'te', 'no'], ['nahi abhi mat karo', 'hi', 'no']]) {
    const heard = matchIntent(sentence, language, true).intent
    // "Yes, read it" may also be taken as the command itself.
    assert.ok(heard === intent || (intent === 'yes' && heard === 'read_results'), `${sentence}: ${heard}`)
  }
  assert.equal(matchIntent('no sugar for my brother', 'en').intent === 'no', false)
  // Both at once is never a yes.
  for (const sentence of ['అవును కాదు', 'haan nahi', 'yes no']) assert.equal(matchIntent(sentence, 'te', true).intent, 'unclear', sentence)
})

test('every guess of the speech service is tried, best first', () => {
  assert.equal(matchHeard(['హోమ్ కి పెళ్ళి రాత్రి భోజనం', 'హోమ్ కి వెళ్ళు'], 'te').intent, 'go_home')
  assert.equal(matchHeard(['అవి ఉన్న', 'అవును'], 'te', true).intent, 'yes')
  assert.equal(matchHeard(['వెనక్కి', 'హోమ్'], 'te').intent, 'go_back')
  assert.deepEqual(matchHeard([], 'te'), { intent: 'unclear', options: [], guesses: [] })
})

test('half a command gives likely actions to choose from', () => {
  const guesses = text => matchHeard([text], 'te').guesses?.map(({ intent }) => intent)
  for (const text of ['kii vellu', 'కి వెళ్ళు', 'vellu', 'పో']) assert.deepEqual(guesses(text), ['go_home', 'go_back'], text)
  assert.deepEqual(guesses('zzz qqq'), [])
})

test('unrelated speech does nothing in any spelling', () => {
  for (const [sentence, language] of [
    ['ee roju vatavaranam ela undi', 'te'], ['nenu market ki velli kuragayalu konnanu', 'te'], ['aaj mausam kaisa hai', 'hi'], ['mere bhai ka naam rahul hai', 'hi'],
    ['my brother is watching cricket with his friends', 'en'], ['please call the plumber tomorrow morning', 'en'], ['where did you put the car keys', 'en'],
    ['నా తమ్ముడు క్రికెట్ ఆడుతున్నాడు', 'te'], ['मेरा भाई क्रिकेट खेल रहा है', 'hi'], ['the train was late so we walked', 'en'], ['project submission ki entha time undi', 'te'],
  ]) assert.deepEqual([matchIntent(sentence, language).intent, matchIntent(sentence, language).options], ['unclear', []], sentence)
})

test('one sound has one form', () => {
  for (const spellings of [['వెనక్కి', 'venakki', 'venaki'], ['చక్కెర', 'chakkera', 'chakera'], ['వెళ్లు', 'vellu', 'velu'], ['హోమ్', 'home', 'hom'], ['नमक', 'namak'], ['सहायता', 'sahayata']]) {
    assert.equal(new Set(spellings.map(soundOf)).size, 1, spellings.map(soundOf).join())
  }
})
