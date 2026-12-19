import assert from 'node:assert/strict'
import { test } from 'node:test'
import i18n from 'i18next'
import { textAnalysisLocale } from '../src/textAnalysisLocales.js'
import { uiLocale } from '../src/uiLocales.js'
import { choicesOf, replyText, runIntent, tellAll } from '../src/voice/actions.js'
import { matchIntent } from '../src/voice/intents.js'
import { loadVoiceSettings, mayListenForAnswer, nextRate, saveVoiceSettings } from '../src/voice/settings.js'
import { pickVoice } from '../src/voice/speech.js'
import { voiceLocale } from '../src/voiceLocales.js'

const languages = ['en', 'te', 'hi']
const translators = await Promise.all(languages.map(async lng => {
  const instance = i18n.createInstance()
  await instance.init({ lng, resources: { [lng]: { translation: { sendError: { en: 'The photos could not be sent.', te: 'ఫోటోలు పంపలేకపోయాము.', hi: 'फ़ोटो भेजी नहीं जा सकीं।' }[lng], voice: voiceLocale(lng), ui: uiLocale(lng), text: textAnalysisLocale(lng) } } }, interpolation: { escapeValue: false } })
  return instance.t
}))

function screen(overrides = {}) {
  const moves = []
  return { moves, path: '/scan/ingredients', search: '', assisted: false, canGoBack: false, options: [], question: null, last: null,
    lang: 'en', rate: 1, firstLimit: () => true, setRate() {}, setLanguage() {}, navigate: to => moves.push(to), screen: () => undefined, ...overrides }
}
const run = (intent, app, slots = {}) => runIntent({ intent, slots }, app)

test('going home keeps the mode', () => {
  for (const [assisted, address] of [[false, '/'], [true, '/assisted']]) {
    const app = screen({ assisted })
    assert.equal(run('go_home', app).say, 'openedHome')
    assert.deepEqual(app.moves, [address])
  }
  const home = screen({ path: '/' })
  assert.equal(run('go_home', home).say, 'alreadyHome')
  assert.deepEqual(home.moves, [])
})

test('going back uses the screen first, then history, and never leaves the app', () => {
  let stepped = 0
  const inside = screen({ canGoBack: true, screen: intent => intent === 'go_back' ? () => { stepped += 1 } : undefined })
  run('go_back', inside)
  assert.equal(stepped, 1)
  assert.deepEqual(inside.moves, [])

  const visited = screen({ canGoBack: true })
  run('go_back', visited)
  assert.deepEqual(visited.moves, [-1])

  const opened = screen({ assisted: true })
  run('go_back', opened)
  assert.deepEqual(opened.moves, ['/assisted'])

  const first = screen({ path: '/' })
  assert.equal(run('go_back', first).say, 'alreadyHome')
  assert.deepEqual(first.moves, [])
})

test('a number picks an offered choice', () => {
  const offered = runIntent(matchIntent('home or back', 'en'), screen())
  assert.deepEqual(offered.options.map(({ intent }) => intent), ['go_home', 'go_back'])
  const app = screen({ options: offered.options })
  assert.equal(runIntent(matchIntent('one', 'en'), app).say, 'openedHome')
  assert.deepEqual(app.moves, ['/'])
  assert.equal(runIntent(matchIntent('three', 'en'), app).say, 'noQuestion')
  assert.equal(run('no', app).say, 'okay')
  assert.deepEqual(run('yes', app).options, offered.options)
  assert.equal(run('yes', screen()).say, 'noQuestion')
})

test('stop says nothing, and repeat gives the last reply', () => {
  assert.equal(run('stop', screen()), null)
  assert.equal(run('repeat', screen()).say, 'nothingToRepeat')
  const last = run('help', screen())
  assert.equal(run('repeat', screen({ last })), last)
})

test('continue works only where a screen offers it', () => {
  assert.equal(run('continue', screen()).say, 'notHere')
  let continued = false
  assert.equal(run('continue', screen({ screen: () => () => { continued = true } })).say, 'continuing')
  assert.ok(continued)
})

test('replies are complete and stay in the chosen language', () => {
  const replies = [
    ...[{ speed: 'slower' }, { speed: 'faster' }, { speed: 'normal' }].flatMap(slots => [0.7, 1, 1.2].map(rate => run('speech_speed', screen({ rate }), slots))),
    ...[true, false].map(on => run('assisted_mode', screen(), { on })),
    ...[{}, { language: 'te' }].map(slots => run('change_language', screen(), slots)),
    run('my_allergies', screen(), { allergens: ['milk', 'peanut'] }),
    ...[true, false].map(saved => run('save_allergies', screen({ screen: () => () => saved }), { allergens: ['milk'] })),
    ...['scan_label', 'type_label'].flatMap(intent => [run(intent, screen()), run(intent, screen({ screen: name => name === 'go_back' ? () => {} : undefined }))]),
    ...['pressPhoto', 'photoRemoved'].flatMap(say => ['ui.camera', 'ui.browse', 'ui.addPhotos'].map(button => ({ say, button }))),
    ...['photosFull', 'photoAdded', 'noPhoto', 'rotated', 'backToPhotos', 'labelRead', 'compareStarted', 'compareFirst', 'alternativesCompare', 'datesFromLabel',
      'ui.reading', 'ui.barcodeStarting', 'ui.barcodeAim', 'ui.cameraBlocked', 'ui.rotateFailed', 'ui.nothingFound'].map(say => ({ say })),
    tellAll('sendError'),
    ...['pressAnswer', 'openedSettings', 'example'].map(say => ({ say })),
    ...['/', '/scan/ingredients', '/my-allergies', '/analyze/text'].map(path => run('stuck', screen({ path }))),
    run('stuck', screen({ screen: name => name === 'result' ? () => {} : undefined })),
    ...['my_allergies', 'go_home', 'go_back', 'help', 'repeat', 'continue', 'yes', 'no', 'expiry_date', 'alternatives']
      .flatMap(intent => [run(intent, screen()), run(intent, screen({ path: '/' }))]),
    runIntent({ intent: 'unclear', options: ['scan_label', 'expiry_date'].map(intent => ({ intent, slots: {} })) }, screen()),
    runIntent({ intent: 'unclear', options: [] }, screen()),
    ...['silent', 'blocked', 'offline', 'language', 'failed', 'continuing', 'okay'].map(say => ({ say })),
  ]
  languages.forEach((language, index) => {
    for (const reply of replies) {
      const text = replyText(reply, translators[index], language)
      assert.ok(text && text !== reply.say, `${language} ${reply.say}`)
      assert.doesNotMatch(text, /{{|undefined/)
      if (language !== 'en') assert.doesNotMatch(text, /[a-z]/i)
      const shown = replyText(reply, translators[index], language, true)
      assert.ok(shown && !shown.includes('voice.'))
      if (!reply.options?.length) assert.equal(shown, text)
      else assert.ok(shown.length < text.length)
    }
  })
})

test('every example and button the app shows is understood', () => {
  const meant = { slower: ['speech_speed', { speed: 'slower' }], faster: ['speech_speed', { speed: 'faster' }], normal_speed: ['speech_speed', { speed: 'normal' }],
    assisted_on: ['assisted_mode', { on: true }], assisted_off: ['assisted_mode', { on: false }], add_allergy: ['my_allergies', { allergens: ['milk'] }],
    ...Object.fromEntries(['sugars', 'added_sugars', 'salt', 'fat', 'saturated_fat', 'trans_fat', 'energy']
      .map(nutrient => [`nutrient_${nutrient}`, ['ask_nutrient', { nutrients: [nutrient] }]])),
    ...Object.fromEntries(languages.map(language => [`language_${language}`, ['change_language', { language }]])) }
  for (const language of languages) for (const [key, text] of Object.entries(voiceLocale(language))) {
    if (!key.startsWith('say_')) continue
    const { intent, slots } = matchIntent(text, language)
    assert.deepEqual([intent, slots], meant[key.slice(4)] ?? [key.slice(4), {}], `${language} ${text}`)
  }
})

test('every screen opens in the current mode', () => {
  for (const [intent, path] of Object.entries({ scan_label: '/scan/ingredients', type_label: '/analyze/text', my_allergies: '/my-allergies', voice_settings: '/voice-settings' })) {
    for (const [assisted, address] of [[false, path], [true, `/assisted${path}`]]) {
      const app = screen({ path: '/', assisted })
      run(intent, app)
      assert.deepEqual(app.moves, [address])
      const there = screen({ path, assisted })
      run(intent, there)
      assert.deepEqual(there.moves, [])
    }
  }
})

test('an open packet is never lost to a new scan', () => {
  const inside = { screen: intent => intent === 'go_back' ? () => {} : undefined }
  for (const path of ['/scan/ingredients', '/analyze/text']) for (const intent of ['scan_label', 'type_label']) {
    const app = screen({ path, ...inside })
    assert.equal(run(intent, app).say, 'packetOpen')
    assert.deepEqual(app.moves, [])
  }
  let typed = false
  const photos = screen({ screen: intent => intent === 'type_label' ? () => { typed = true } : undefined })
  assert.equal(run('type_label', photos).say, 'openedType')
  assert.ok(typed)
  assert.deepEqual(photos.moves, [])
})

test('questions about a packet need a result', () => {
  for (const [intent, slots] of [['read_results'], ['is_harmful'], ['read_details'], ['ask_nutrient', { nutrients: ['salt'] }], ['too_much'], ['allergens']]) {
    const none = run(intent, screen({ path: '/' }), slots)
    assert.equal(none.say, 'noResult')
    assert.deepEqual(none.question, { intent: 'scan_label', slots: {} })
    assert.equal(run(intent, screen({ path: '/analyze/text' }), slots).say, 'notReady')
    const on = names => screen({ path: '/analyze/text', screen: name => names.includes(name) ? () => {} : undefined })
    assert.equal(run(intent, on(['go_back']), slots).say, 'notReady')
    assert.equal(run(intent, on(['go_back', 'loading']), slots).say, 'text.loading')
  }
})

test('"is this food fresh" reads the printed dates, or asks for the packet', () => {
  for (const [language, sentence] of [['en', 'Is this food fresh?'], ['te', 'ఇది తాజాగా ఉందా?'], ['hi', 'क्या यह खाना ताज़ा है?']]) {
    const asked = runIntent(matchIntent(sentence, language), screen({ path: '/' }))
    assert.equal(asked.say, 'datesFromLabel')
    assert.equal(asked.question, undefined)
  }
  assert.equal(voiceLocale('en').datesFromLabel, 'FoodWise checks packaged food labels. Scan the packet to read its dates.')
})

test('the doctor note follows only the first daily limit', () => {
  const result = { whole_packet: { data: { nutrients: [{ nutrient: 'salt', status: 'value', value: '2', unit: 'g' }] } } }
  let told = 0
  const app = screen({ path: '/analyze/text', firstLimit: () => ++told === 1, screen: name => name === 'result' ? () => ({ result, allergies: [] }) : undefined })
  const spoken = reply => replyText(reply, translators[0], 'en')
  const read = run('read_results', app)
  assert.match(spoken(read), /^We cannot tell from this label\. .*ask your doctor/)
  assert.deepEqual(read.question, { intent: 'read_details', slots: {} })
  assert.match(spoken(read), /details\?$/)
  assert.doesNotMatch(spoken(run('too_much', app)), /average adult/)
  assert.equal(spoken(read), spoken(read))
  const verdict = run('is_harmful', app)
  assert.match(spoken(verdict), /^We cannot tell .*hear more\?$/)
  assert.deepEqual(verdict.question, { intent: 'read_results', slots: { rest: true } })
  assert.doesNotMatch(spoken(run('yes', { ...app, question: verdict.question })), /We cannot tell from this label/)
  const comparing = run('is_harmful', { ...app, screen: name => name === 'comparing' ? true : app.screen(name) })
  assert.deepEqual(comparing.question, { intent: 'compare', slots: {} })
  assert.match(spoken(run('scan_label', app, { about: true })), /daily limit for salt with about 2 and a half packets/)
  assert.equal(run('scan_label', { ...app, screen: name => app.screen(name) ?? (name === 'go_back' ? () => {} : undefined) }).say, 'packetOpen')
})

test('photo steps use the handlers of the screen', () => {
  const on = handlers => screen({ path: '/scan/ingredients', screen: name => handlers[name] })
  assert.deepEqual(run('take_photo', on({ take_photo: () => 'ui.camera' })), { say: 'pressPhoto', button: 'ui.camera' })
  assert.equal(run('take_photo', on({ take_photo: () => null })).say, 'photosFull')
  const turns = []
  const photo = on({ take_photo: () => 'ui.camera', rotate: degrees => { turns.push(degrees) } })
  run('rotate', photo); run('rotate', photo, { side: 'left' })
  assert.deepEqual(turns, [90, -90])
  assert.equal(run('rotate', on({ take_photo: () => 'ui.camera' })).say, 'noPhoto')
  assert.equal(run('rotate', screen({ path: '/' })).say, 'notHere')
  assert.equal(run('retake', on({ take_photo: () => 'ui.camera' })).say, 'pressPhoto')
  assert.equal(run('continue', on({ continue: () => 'noPhoto' })).say, 'noPhoto')
})

test('the barcode camera starts on the scan page and is offered elsewhere', () => {
  let started = 0
  run('scan_barcode', screen({ screen: name => name === 'scan_barcode' ? () => { started += 1 } : undefined }))
  assert.equal(started, 1)
  const home = screen({ path: '/', assisted: true })
  const offered = run('scan_barcode', home)
  assert.deepEqual(home.moves, ['/assisted/scan/ingredients'])
  assert.deepEqual(offered.question, { intent: 'scan_barcode', slots: {} })
})

test('comparing keeps the first packet, then reads the verdicts', () => {
  const on = handlers => screen({ path: '/scan/ingredients', screen: name => handlers[name] })
  assert.equal(run('compare', on({ go_back: () => {}, compare: () => undefined })).say, 'compareStarted')
  const packet = value => ({ original_text: 'x', nutrition: { data: { values: [{ nutrient: 'fat', basis: 'per_100_g', kind: 'nutrient',
    amount: { status: 'number', normalized_value: value, normalized_unit: 'g', qualifier: null } }] } } })
  const reply = run('compare', on({ go_back: () => {}, compare: () => ({ first: packet('4'), second: packet('9') }) }))
  const text = replyText(reply, translators[0], 'en')
  assert.match(text, /Fat: lower in packet 1\./)
  assert.match(text, /Sugar: cannot be compared\./)
  assert.match(text, /does not mean better overall/)
  assert.match(replyText(run('compare', on({ kept: {} })), translators[0], 'en'), /ready to compare\. Now add the second packet/)
  assert.equal(run('compare', screen({ path: '/' })).say, 'compareFirst')
  assert.equal(run('compare', screen({ path: '/analyze/text' })).say, 'notReady')
  assert.equal(run('alternatives', on({ result: () => {} })).question.intent, 'compare')
  assert.equal(replyText(tellAll('ui.unreadableTitle', 'voice.labelRead'), translators[0], 'en').startsWith('Could not read'), true)
})

test('an allergy is saved only after yes', () => {
  const saved = []
  const app = screen({ path: '/', screen: intent => intent === 'save_allergies' ? keys => { saved.push(...keys); return true } : undefined })
  const asked = run('my_allergies', app, { allergens: ['peanut'] })
  assert.equal(asked.say, 'confirmAllergies')
  assert.deepEqual(app.moves, ['/my-allergies'])
  assert.deepEqual(choicesOf(asked).map(({ label }) => label), ['yes', 'no'])
  assert.equal(run('no', { ...app, question: asked.question }).say, 'okay')
  assert.deepEqual(saved, [])
  assert.equal(run('yes', { ...app, question: asked.question }).say, 'savedAllergies')
  assert.deepEqual(saved, ['peanut'])
  assert.equal(run('yes', app).say, 'noQuestion')
})

test('language, mode and speed change at once', () => {
  const changed = []
  run('change_language', screen({ setLanguage: language => changed.push(language) }), { language: 'te' })
  assert.deepEqual(changed, ['te'])
  assert.equal(run('change_language', screen()).options.length, 3)
  const app = screen({ path: '/scan/ingredients', search: '?lang=te' })
  run('assisted_mode', app, { on: true })
  assert.deepEqual(app.moves, [{ pathname: '/assisted/scan/ingredients', search: '?lang=te' }])
  const on = screen({ assisted: true })
  run('assisted_mode', on, { on: true })
  assert.deepEqual(on.moves, [])
  const rates = []
  run('speech_speed', screen({ rate: 0.85, setRate: rate => rates.push(rate) }), { speed: 'slower' })
  assert.equal(run('speech_speed', screen({ rate: 0.7, setRate: rate => rates.push(rate) }), { speed: 'slower' }).say, 'speedSlowest')
  assert.deepEqual(rates, [0.7])
  assert.equal(nextRate(1.2, 'faster'), null)
  assert.equal(nextRate(0.7, 'normal'), 1)
})

test('voice copy is complete and keeps its placeholders in every language', () => {
  const names = text => (text.match(/{{\w+}}/g) ?? []).sort()
  for (const language of ['te', 'hi']) {
    const translated = voiceLocale(language)
    for (const [key, text] of Object.entries(voiceLocale('en'))) {
      assert.ok(translated[key], `${language} ${key}`)
      assert.deepEqual(names(translated[key]), names(text), `${language} ${key}`)
    }
  }
})

test('a voice always matches the language, and one on the device is preferred', () => {
  const voices = [
    { name: 'online', lang: 'te-IN', localService: false }, { name: 'british', lang: 'en-GB', localService: true },
    { name: 'indian', lang: 'en-IN', localService: true }, { name: 'phone', lang: 'te_IN', localService: true },
  ]
  assert.equal(pickVoice(voices, 'te').name, 'phone')
  assert.equal(pickVoice(voices, 'en').name, 'indian')
  assert.equal(pickVoice(voices, 'hi'), null)
})

test('voice starts off and survives broken or missing storage', () => {
  const off = { enabled: true, explained: false, speak: false, autoRead: false, autoAnswer: true, rate: 1 }
  const store = new Map()
  const storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) }
  assert.deepEqual(loadVoiceSettings(storage), off)
  assert.equal(saveVoiceSettings({ enabled: false, explained: true, speak: true, autoRead: true, autoAnswer: false, rate: 0.85 }, storage), true)
  assert.deepEqual(loadVoiceSettings(storage), { enabled: false, explained: true, speak: true, autoRead: true, autoAnswer: false, rate: 0.85 })
  assert.deepEqual(loadVoiceSettings({ getItem: () => '{broken' }), off)
  assert.equal(loadVoiceSettings({ getItem: () => '{"rate":9}' }).rate, 1)
  const blocked = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
  assert.deepEqual(loadVoiceSettings(blocked), off)
  assert.doesNotThrow(() => saveVoiceSettings(off, blocked))
})

test('a half-heard command and a second silence both offer three or four actions that work on the screen', () => {
  const on = (path, ...names) => screen({ path, screen: name => names.includes(name) ? () => {} : undefined })
  const screens = {
    home: on('/'), scan: on('/scan/ingredients', 'scan_barcode', 'take_photo', 'type_label', 'continue'),
    photos: on('/scan/ingredients', 'scan_barcode', 'take_photo', 'retake', 'rotate', 'type_label', 'continue'),
    check: on('/scan/ingredients', 'go_back', 'continue'), loading: on('/analyze/text', 'go_back', 'loading'),
    result: on('/scan/ingredients', 'go_back', 'result', 'compare'), type: on('/analyze/text', 'continue'),
    allergies: on('/my-allergies', 'save_allergies'), settings: on('/voice-settings'),
  }
  for (const [name, app] of Object.entries(screens)) {
    const reply = run('stuck', app)
    assert.deepEqual(run('partly', app).options, reply.options, name)
    assert.ok(reply.options.length >= 3 && reply.options.length <= 4, name)
    assert.ok(reply.missed && reply.guess, name)
    assert.deepEqual(choicesOf(reply).map(({ number }) => number), reply.options.map((_, index) => index + 1))
    if (name === 'result') continue
    for (const option of reply.options) assert.notEqual(runIntent(option, app)?.say, 'notHere', `${name} ${option.intent}`)
  }
})

test('two failed tries keep what was asked, but never old guesses', () => {
  const question = { intent: 'read_results', slots: {} }
  assert.deepEqual([run('stuck', screen({ question })).say, run('stuck', screen({ question })).keep], ['pressAnswer', true])
  const { options } = run('change_language', screen())
  assert.equal(run('stuck', screen({ options })).options, options)
  const home = run('stuck', screen({ path: '/' }))
  assert.notDeepEqual(run('stuck', screen({ path: '/my-allergies', options: home.options, guess: true })).options, home.options)
  assert.equal(runIntent({ intent: 'number', slots: { number: 2 } }, screen({ path: '/', options: home.options })).say, 'openedType')
})

test('a half-heard command is never met with silence', () => {
  const heard = { intent: 'unclear', options: [], guesses: [{ intent: 'go_home', slots: {} }, { intent: 'go_back', slots: {} }] }
  const reply = runIntent(heard, screen({ path: '/my-allergies' }))
  assert.equal(reply.say, 'partly')
  assert.deepEqual(choicesOf(reply).map(({ number, label }) => [number, label]), [[1, 'say_go_home'], [2, 'say_go_back'], [3, 'say_scan_label'], [4, 'say_change_language']])
  for (const language of languages) assert.ok(replyText(reply, translators[languages.indexOf(language)], language, true).startsWith({ en: 'I didn’t catch that fully', te: 'నాకు పూర్తిగా అర్థం కాలేదు', hi: 'पूरी बात समझ नहीं आई' }[language]))
  // An open question keeps its yes and no buttons.
  const question = { intent: 'read_results', slots: {} }
  const kept = runIntent(heard, screen({ question }))
  assert.deepEqual([kept.say, kept.keep], ['pressAnswer', true])
})

test('the microphone opens by itself only after a spoken question, and only once it has been pressed', () => {
  const settings = { enabled: true, explained: true, speak: true, autoRead: false, autoAnswer: true, rate: 1 }
  const now = { reply: { say: 'noResult', question: { intent: 'scan_label', slots: {} } }, spoken: true, pressed: true, visible: true, tries: 0 }
  const may = (change = {}, preferences = {}) => mayListenForAnswer({ ...settings, ...preferences }, { ...now, ...change })
  assert.equal(may(), true)
  // Each of these alone keeps it closed.
  for (const change of [{ pressed: false }, { spoken: false }, { visible: false }, { tries: 2 }]) assert.equal(may(change), false, JSON.stringify(change))
  for (const off of [{ autoAnswer: false }, { enabled: false }, { explained: false }]) assert.equal(may({}, off), false, JSON.stringify(off))
  // Numbered choices and a repeated question count. Plain replies do not.
  const question = { intent: 'read_results', slots: {} }
  for (const reply of [run('change_language', screen()), run('partly', screen()), run('partly', screen({ question })), run('scan_label', screen({ path: '/' }))]) assert.equal(may({ reply }), true, reply.say)
  for (const reply of [run('go_home', screen()), run('help', screen()), run('no', screen({ question })), { say: 'silent', forget: true, keep: true, missed: true }, null]) {
    assert.equal(may({ reply }), false, reply?.say)
  }
})

test('someone who accepted the old microphone message sees the new one first', () => {
  const stored = value => loadVoiceSettings({ getItem: () => JSON.stringify(value) })
  const old = { enabled: true, explained: true, speak: true, autoRead: false, rate: 1 }
  assert.deepEqual([stored(old).explained, stored(old).autoAnswer], [false, true])
  assert.deepEqual([stored({ ...old, autoAnswer: true }).explained, stored({ ...old, autoAnswer: false }).autoAnswer], [true, false])
  assert.ok(voiceLocale('en').explain.includes('After FoodWise asks you a question, it will listen for a few seconds for your answer.'))
  for (const language of ['te', 'hi']) assert.match(voiceLocale(language).explain, { te: /ప్రశ్న అడిగిన తర్వాత, మీ సమాధానం కోసం కొన్ని సెకన్లు/, hi: /सवाल पूछेगा, तो आपके जवाब के लिए कुछ सेकंड/ }[language])
})
