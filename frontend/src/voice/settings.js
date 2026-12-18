// Voice preferences on this device. Both start as false.
// explained: the microphone message was accepted. speak: replies are read aloud.
const storageKey = 'foodwise.voice'

export function loadVoiceSettings(storage) {
  try {
    const stored = JSON.parse((storage ?? globalThis.localStorage).getItem(storageKey))
    return { explained: stored?.explained === true, speak: stored?.speak === true }
  } catch {
    return { explained: false, speak: false }
  }
}

export function saveVoiceSettings(settings, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(storageKey, JSON.stringify(settings))
  } catch { /* Storage may be unavailable. The choice then lasts until the page closes. */ }
}
