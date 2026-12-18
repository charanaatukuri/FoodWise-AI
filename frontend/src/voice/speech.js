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

// Listens for one utterance. Resolves to { type: 'heard', text } or to
// { type: 'silent' | 'blocked' | 'offline' | 'language' | 'failed' | 'stopped' }.
export function listen({ lang }) {
  stop()
  return new Promise(resolve => {
    const recognition = new (Recognition())()
    let outcome = { type: 'silent' }
    const finish = value => {
      if (endListening === cancel) endListening = null
      resolve(value)
    }
    const cancel = () => { finish({ type: 'stopped' }); recognition.abort() }
    endListening = cancel
    recognition.lang = tags[lang]
    recognition.continuous = false
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = event => {
      const text = Array.from(event.results, result => result[0].transcript).join(' ').trim()
      if (text) outcome = { type: 'heard', text }
    }
    recognition.onerror = event => { outcome = { type: errors[event.error] ?? 'failed' } }
    recognition.onend = () => finish(outcome)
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
