import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { chime, listen, longestAnswer, longestTurn, readingsOf, silenceAfter, stop } from '../src/voice/speech.js'

// A stand-in for the browser's recognizer. It sends what Edge was seen to send: results that grow, a fixed
// confidence of 0.5 until a part is final, and sometimes a final result without any words.
let mic = null
class FakeRecognition {
  constructor() { mic = this; this.calls = [] }
  start() { this.calls.push('start') }
  stop() { this.calls.push('stop') }
  abort() { this.calls.push('abort') }
  say(...parts) {
    const results = parts.map(part => {
      const { texts, final = false } = typeof part === 'string' ? { texts: [part] } : part
      return Object.assign(texts.map(transcript => ({ transcript, confidence: final ? 1 : .5 })), { isFinal: final })
    })
    this.onresult({ results })
  }
}

const before = { recognition: globalThis.SpeechRecognition, info: console.info }
let logged = []
beforeEach(() => { globalThis.SpeechRecognition = FakeRecognition; logged = []; console.info = (...values) => logged.push(values) })
afterEach(() => { stop(); globalThis.SpeechRecognition = before.recognition; console.info = before.info })

function begin(t, lang = 'te') {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const turn = { live: [], opened: 0, outcome: null }
  turn.done = listen({ lang, onOpen: () => { turn.opened += 1 }, onText: text => turn.live.push(text) }).then(outcome => { turn.outcome = outcome; return outcome })
  return turn
}

test('listens without a break, shows words live and asks for five guesses', async t => {
  const turn = begin(t)
  assert.deepEqual([mic.lang, mic.continuous, mic.interimResults, mic.maxAlternatives], ['te-IN', true, true, 5])
  // "Speak now" must wait for this: words before it are lost.
  assert.equal(turn.opened, 0)
  mic.onaudiostart()
  assert.equal(turn.opened, 1)
  mic.say('హోమ్')
  mic.say('హోమ్ కి')
  // A pause in the middle of the command, shorter than the silence that ends it.
  t.mock.timers.tick(silenceAfter - 100)
  mic.say('హోమ్ కి వెళ్ళు')
  t.mock.timers.tick(silenceAfter - 100)
  assert.deepEqual(mic.calls, ['start'])
  t.mock.timers.tick(100)
  assert.deepEqual(mic.calls, ['start', 'stop'])
  mic.say({ texts: ['హోమ్ కి వెళ్ళు.'], final: true })
  mic.onend()
  assert.deepEqual(await turn.done, { type: 'heard', text: 'హోమ్ కి వెళ్ళు.', texts: ['హోమ్ కి వెళ్ళు.'] })
  assert.deepEqual(turn.live.slice(0, 3), ['హోమ్', 'హోమ్ కి', 'హోమ్ కి వెళ్ళు'])
})

test('every transcript is written to the console with its language and confidence', async t => {
  const turn = begin(t, 'hi')
  mic.say({ texts: ['होम', 'हम'], final: true })
  mic.onend()
  await turn.done
  assert.deepEqual(logged, [['[FoodWise voice]', { heard: 'होम', others: ['हम'], language: 'hi-IN', confidence: 1, final: true }]])
})

test('an empty result or a late error never removes what was heard', async t => {
  const turn = begin(t)
  mic.say('అవును')
  mic.say({ texts: [''], final: true })
  mic.onerror({ error: 'network' })
  mic.onend()
  assert.equal((await turn.done).text, 'అవును')
})

test('stops after ten seconds, and does not wait for a browser that never ends', async t => {
  const turn = begin(t)
  mic.onaudiostart()
  // Someone keeps talking.
  for (let time = 0; time < longestTurn; time += 1000) {
    mic.say(`మాట ${time}`)
    t.mock.timers.tick(1000)
  }
  assert.ok(mic.calls.includes('stop'))
  t.mock.timers.tick(1000)
  assert.equal((await turn.done).type, 'heard')
  assert.equal(mic.calls.at(-1), 'abort')
})

test('silence, errors and a press to stop are told apart', async t => {
  const silent = begin(t)
  mic.onend()
  assert.equal((await silent.done).type, 'silent')
  for (const [error, type] of [['not-allowed', 'blocked'], ['network', 'offline'], ['language-not-supported', 'language'], ['no-speech', 'silent']]) {
    const turn = listen({ lang: 'te' })
    mic.onerror({ error })
    mic.onend()
    assert.equal((await turn).type, type)
  }
  const turn = listen({ lang: 'te' })
  mic.say('హోమ్')
  stop()
  assert.equal((await turn).type, 'stopped')
})

test('parts of a result are joined, and Android repeats are not', () => {
  const read = (...parts) => readingsOf(parts.map(texts => texts.map(transcript => ({ transcript, confidence: 1 })))).texts
  assert.deepEqual(read(['home ki'], ['vellu']), ['home ki vellu'])
  assert.deepEqual(read(['home'], ['home ki'], ['home ki vellu']), ['home ki vellu'])
  assert.deepEqual(read([''], ['అవును']), ['అవును'])
  assert.deepEqual(read(['home ki', 'hum ki'], ['pellu', 'vellu']), ['home ki pellu', 'hum ki vellu'])
  assert.deepEqual(read(['']), [])
})

test('the microphone closes six seconds after it opened for an answer, also while someone talks', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  assert.equal(longestAnswer, 6000)
  const turn = listen({ lang: 'te', longest: longestAnswer })
  mic.onaudiostart()
  for (let time = 0; time < 5000; time += 1000) {
    t.mock.timers.tick(1000)
    mic.say(`మాట ${time}`)
  }
  t.mock.timers.tick(999)
  assert.deepEqual(mic.calls, ['start'])
  t.mock.timers.tick(1)
  assert.deepEqual(mic.calls, ['start', 'stop'])
  mic.onend()
  await turn
})

test('a browser that does not report an open microphone gets no extra time', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const turn = listen({ lang: 'te', longest: longestAnswer })
  t.mock.timers.tick(5000)
  mic.say('అవును')
  t.mock.timers.tick(1000)
  assert.deepEqual(mic.calls, ['start', 'stop'])
  mic.onend()
  assert.equal((await turn).text, 'అవును')
})

test('the chime is short and soft, and a device without sound is no problem', () => {
  const before = globalThis.AudioContext
  const [ends, levels] = [[], []]
  const gain = { setValueAtTime() {}, linearRampToValueAtTime: value => levels.push(value) }
  globalThis.AudioContext = class {
    currentTime = 0
    createOscillator() { const note = { frequency: {}, connect: to => to, start() {}, stop: time => { ends.push(time); queueMicrotask(() => note.onended?.()) } }; return note }
    createGain() { return { gain, connect: to => to } }
    close() {}
  }
  try {
    chime()
    assert.ok(Math.max(...ends) < .3 && Math.max(...levels) <= .1)
    globalThis.AudioContext = undefined
    assert.doesNotThrow(chime)
  } finally {
    globalThis.AudioContext = before
  }
})
