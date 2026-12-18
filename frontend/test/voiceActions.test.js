import assert from 'node:assert/strict'
import { test } from 'node:test'
import i18n from 'i18next'
import { replyText, runIntent } from '../src/voice/actions.js'
import { matchIntent } from '../src/voice/intents.js'
import { loadVoiceSettings, saveVoiceSettings } from '../src/voice/settings.js'
import { pickVoice } from '../src/voice/speech.js'
import { voiceLocale } from '../src/voiceLocales.js'

const languages = ['en', 'te', 'hi']
const translators = await Promise.all(languages.map(async lng => {
  const instance = i18n.createInstance()
  await instance.init({ lng, resources: { [lng]: { translation: voiceLocale(lng) } }, interpolation: { escapeValue: false } })
  return instance.t
}))

function screen(overrides = {}) {
  const moves = []
  return { moves, path: '/scan/ingredients', assisted: false, canGoBack: false, options: [], last: null,
    navigate: to => moves.push(to), screen: () => undefined, ...overrides }
}
const run = (intent, app) => runIntent({ intent, slots: {} }, app)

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
  assert.deepEqual(offered.options, ['go_home', 'go_back'])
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
    ...['go_home', 'go_back', 'help', 'repeat', 'continue', 'yes', 'no', 'check_freshness', 'expiry_date', 'alternatives']
      .flatMap(intent => [run(intent, screen()), run(intent, screen({ path: '/' }))]),
    runIntent({ intent: 'unclear', options: ['check_freshness', 'expiry_date'] }, screen()),
    runIntent({ intent: 'unclear', options: [] }, screen()),
    ...['silent', 'blocked', 'offline', 'language', 'failed', 'continuing', 'okay'].map(say => ({ say })),
  ]
  languages.forEach((language, index) => {
    for (const reply of replies) {
      const text = replyText(reply, translators[index], language)
      assert.ok(text && text !== reply.say, `${language} ${reply.say}`)
      assert.doesNotMatch(text, /{{|undefined/)
      if (language !== 'en') assert.doesNotMatch(text, /[a-z]/i)
    }
  })
})

test('every example the app suggests is understood', () => {
  for (const language of languages) for (const [key, text] of Object.entries(voiceLocale(language))) {
    if (key.startsWith('say_')) assert.equal(matchIntent(text, language).intent, key.slice(4), `${language} ${text}`)
  }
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
  const off = { explained: false, speak: false }
  const store = new Map()
  const storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) }
  assert.deepEqual(loadVoiceSettings(storage), off)
  saveVoiceSettings({ explained: true, speak: true }, storage)
  assert.deepEqual(loadVoiceSettings(storage), { explained: true, speak: true })
  assert.deepEqual(loadVoiceSettings({ getItem: () => '{broken' }), off)
  const blocked = { getItem() { throw new Error('blocked') }, setItem() { throw new Error('blocked') } }
  assert.deepEqual(loadVoiceSettings(blocked), off)
  assert.doesNotThrow(() => saveVoiceSettings(off, blocked))
})
