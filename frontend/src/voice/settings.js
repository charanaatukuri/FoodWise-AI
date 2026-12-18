// Voice preferences on this device. Nothing listens or speaks until the user first asks for it.
// enabled: voice help is offered at all. explained: the microphone message was accepted.
// speak: replies are read aloud. autoRead: a new result is read without asking. rate: one of the speeds below.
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
    return { enabled: stored?.enabled !== false, explained: stored?.explained === true, speak: stored?.speak === true,
      autoRead: stored?.autoRead === true,
      rate: rates.includes(stored?.rate) ? stored.rate : 1 }
  } catch {
    return { enabled: true, explained: false, speak: false, autoRead: false, rate: 1 }
  }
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
