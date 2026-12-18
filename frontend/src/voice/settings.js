// Voice preferences on this device. Voice starts off.
// explained: the microphone message was accepted. speak: replies are read aloud. rate: one of the speeds below.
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
    return { explained: stored?.explained === true, speak: stored?.speak === true,
      rate: rates.includes(stored?.rate) ? stored.rate : 1 }
  } catch {
    return { explained: false, speak: false, rate: 1 }
  }
}

export function saveVoiceSettings(settings, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(storageKey, JSON.stringify(settings))
  } catch { /* Storage may be unavailable. The choice then lasts until the page closes. */ }
}
