// The only file that touches the browser speech objects. Everything else can be tested without a browser.
// Audio never reaches FoodWise. Some browsers, Chrome among them, send it to their maker to turn it into text.

const tags = { en: 'en-IN', te: 'te-IN', hi: 'hi-IN' }
const Recognition = () => globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition
const errors = {
  'no-speech': 'silent', 'audio-capture': 'blocked', 'not-allowed': 'blocked', 'service-not-allowed': 'blocked',
  network: 'offline', 'language-not-supported': 'language',
}

let endListening = null
let endSpeaking = null

export function isSupported() {
  return { listen: Boolean(Recognition()), speak: Boolean(globalThis.speechSynthesis && globalThis.SpeechSynthesisUtterance) }
}

// Android writes te_IN where other systems write te-IN.
const tagOf = voice => voice.lang.replace('_', '-').toLowerCase()

// A voice for another language is never used. Voices on the device come before online ones.
export function pickVoice(voices, lang) {
  const rank = voice => (voice.localService ? 2 : 0) + (tagOf(voice) === tags[lang].toLowerCase() ? 1 : 0)
  return voices.filter(voice => tagOf(voice).split('-')[0] === lang).sort((a, b) => rank(b) - rank(a))[0] ?? null
}

// Browsers may fill the voice list a moment after the page opens.
async function loadVoices() {
  const synth = globalThis.speechSynthesis
  if (!synth.getVoices().length) await new Promise(resolve => {
    const timer = setTimeout(resolve, 1000)
    synth.addEventListener?.('voiceschanged', () => { clearTimeout(timer); resolve() }, { once: true })
  })
  return synth.getVoices()
}

// Edge and Chrome end one-shot listening at the first short pause, so FoodWise decides when the user has finished.
export const silenceAfter = 1500
export const longestTurn = 10000
// How long the microphone stays open for an answer that the user did not press for.
export const longestAnswer = 6000
// The last words can come a moment after listening stops.
const lastWords = 1000

// The parts of a result as one sentence. Android repeats what it already sent at the start of the next part.
function joined(parts) {
  return parts.reduce((text, part) => {
    const next = part.replace(/\s+/g, ' ').trim()
    return !next || text.endsWith(next) ? text : next.startsWith(text) ? next : `${text} ${next}`
  }, '')
}

// Every way to read the result: the best guess of each part first, then the second guess, and so on.
export function readingsOf(results) {
  const parts = Array.from(results, result => Array.from(result, ({ transcript, confidence }) => ({ text: transcript ?? '', confidence })))
    .filter(guesses => guesses.some(({ text }) => text.trim()))
  const most = Math.max(0, ...parts.map(guesses => guesses.length))
  const texts = Array.from({ length: most }, (_, index) => joined(parts.map(guesses => (guesses[index] ?? guesses[0]).text)))
  return { texts: [...new Set(texts)].filter(Boolean), confidence: parts.at(-1)?.[0].confidence ?? null }
}

// Two short, soft notes that say "I am listening". Without sound, the words on screen still say it.
export function chime() {
  try {
    const audio = new (globalThis.AudioContext ?? globalThis.webkitAudioContext)()
    const notes = [[660, 0], [880, .11]].map(([pitch, start]) => {
      const [note, volume] = [audio.createOscillator(), audio.createGain()]
      note.frequency.value = pitch
      volume.gain.setValueAtTime(0, audio.currentTime + start)
      volume.gain.linearRampToValueAtTime(.07, audio.currentTime + start + .02)
      volume.gain.linearRampToValueAtTime(0, audio.currentTime + start + .14)
      note.connect(volume).connect(audio.destination)
      note.start(audio.currentTime + start)
      note.stop(audio.currentTime + start + .15)
      return note
    })
    notes.at(-1).onended = () => audio.close()
  } catch { /* No sound on this device. */ }
}

// Listens for one turn. onOpen is called when the microphone is really open: words before that are lost.
// longest is the most time that the microphone stays open. onText gets the words so far. Resolves to { type: 'heard', text, texts } or to
// { type: 'silent' | 'blocked' | 'offline' | 'language' | 'failed' | 'stopped' }.
export function listen({ lang, longest = longestTurn, onOpen = () => {}, onText = () => {} }) {
  stop()
  return new Promise(resolve => {
    const recognition = new (Recognition())()
    let outcome = { type: 'silent' }
    let opened = false
    let quiet = null
    let end = null
    const finish = value => {
      clearTimeout(quiet)
      clearTimeout(end)
      if (endListening === cancel) endListening = null
      resolve(value)
    }
    const cancel = () => { finish({ type: 'stopped' }); recognition.abort() }
    const complete = () => {
      clearTimeout(quiet)
      clearTimeout(end)
      end = setTimeout(() => { finish(outcome); recognition.abort() }, lastWords)
      recognition.stop()
    }
    const open = () => {
      if (opened) return
      opened = true
      onOpen()
    }
    endListening = cancel
    recognition.lang = tags[lang]
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 5
    recognition.onaudiostart = () => {
      if (opened || endListening !== cancel) return
      clearTimeout(end)
      end = setTimeout(complete, longest)
      open()
    }
    recognition.onresult = event => {
      if (endListening !== cancel) return
      open()
      const { texts, confidence } = readingsOf(event.results)
      // Edge also sends results without any words. They must not remove what was heard.
      if (!texts.length) return
      const isFinal = Boolean(event.results[event.results.length - 1]?.isFinal)
      // Only for checking in the browser's own console. Nothing is stored or sent.
      console.info('[FoodWise voice]', { heard: texts[0], others: texts.slice(1), language: recognition.lang, confidence, final: isFinal })
      if (texts[0] !== outcome.text) {
        clearTimeout(quiet)
        quiet = setTimeout(complete, silenceAfter)
        onText(texts[0])
      }
      outcome = { type: 'heard', text: texts[0], texts }
    }
    recognition.onerror = event => {
      console.info('[FoodWise voice]', { error: event.error, language: recognition.lang })
      // A connection that fails at the end must not lose what was heard.
      if (outcome.type !== 'heard') outcome = { type: errors[event.error] ?? 'failed' }
    }
    recognition.onend = () => finish(outcome)
    // A browser that never reports an open microphone is still stopped.
    end = setTimeout(complete, longest)
    try {
      recognition.start()
    } catch {
      finish({ type: 'failed' })
    }
  })
}

// Resolves to 'done', 'stopped', 'failed' or 'noVoice'.
export async function speak(text, { lang, rate = 1 }) {
  stop()
  if (!isSupported().speak) return 'noVoice'
  let stopped = false
  let finish = () => {}
  const cancel = () => { stopped = true; finish('stopped') }
  endSpeaking = cancel
  const voice = pickVoice(await loadVoices(), lang)
  if (stopped) return 'stopped'
  if (!voice) return 'noVoice'
  // Chrome can cut off one long utterance, so each sentence is spoken on its own.
  const utterances = text.split(/(?<=[.!?।])\s+/).filter(Boolean).map(sentence => {
    const utterance = new SpeechSynthesisUtterance(sentence)
    Object.assign(utterance, { voice, lang: voice.lang, rate })
    return utterance
  })
  if (!utterances.length) return 'done'
  const outcome = await new Promise(resolve => {
    finish = resolve
    utterances.at(-1).onend = () => resolve('done')
    for (const utterance of utterances) {
      utterance.onerror = () => resolve('failed')
      globalThis.speechSynthesis.speak(utterance)
    }
  })
  if (endSpeaking === cancel) endSpeaking = null
  return outcome
}

// Stops listening and speaking at once.
export function stop() {
  endListening?.()
  endSpeaking?.()
  endListening = endSpeaking = null
  globalThis.speechSynthesis?.cancel()
}
