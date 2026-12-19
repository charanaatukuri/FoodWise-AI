// Voice preferences on this device. Nothing listens or speaks until the user first asks for it.
// enabled: voice help is offered at all. explained: the microphone message was accepted.
// speak: replies are read aloud. autoRead: a new result is read without asking. rate: one of the speeds below.
// autoAnswer: the microphone opens by itself after FoodWise asks something.
const storageKey = 'foodwise.voice'
export const rates = [0.7, 0.85, 1, 1.2]

// Returns the next speed, or null at the end of the list.
export function nextRate(rate, speed) {
  if (speed === 'normal') return 1
  return rates[rates.indexOf(rate) + (speed === 'faster' ? 1 : -1)] ?? null
}

export function loadVoiceSettings(storage) {
  try {
    const stored = JSON.parse((storage ?? globalThis.localStorage).getItem(storageKey))
    // Before autoAnswer, the message promised to listen only after a press. Those users must see the new one first.
    const knowsAutoAnswer = typeof stored?.autoAnswer === 'boolean'
    return { enabled: stored?.enabled !== false, explained: stored?.explained === true && knowsAutoAnswer, speak: stored?.speak === true,
      autoRead: stored?.autoRead === true, autoAnswer: stored?.autoAnswer !== false,
      rate: rates.includes(stored?.rate) ? stored.rate : 1 }
  } catch {
    return { enabled: true, explained: false, speak: false, autoRead: false, autoAnswer: true, rate: 1 }
  }
}

// Two answers in a row that were not understood may be other people talking, so the next one needs a press.
const mostTries = 2

// True only when the microphone may open without a press: FoodWise has just asked something aloud, the user has
// pressed the microphone since the page opened, and the page is on screen.
export function mayListenForAnswer({ enabled, explained, autoAnswer }, { reply, spoken, pressed, visible, tries }) {
  const asks = Boolean(reply?.question || reply?.options?.length || reply?.asks)
  return enabled && explained && autoAnswer && asks && spoken && pressed && visible && tries < mostTries
}

// Returns false when the choice could not be stored. It then lasts until the page closes.
export function saveVoiceSettings(settings, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(storageKey, JSON.stringify(settings))
    return true
  } catch {
    return false
  }
}
