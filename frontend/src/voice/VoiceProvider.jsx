import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { basePath, isAssisted, modePath } from '../mode.js'
import { choicesOf, replyText, runIntent } from './actions.js'
import { matchIntent } from './intents.js'
import { loadVoiceSettings, saveVoiceSettings } from './settings.js'
import { isSupported, listen, speak, stop } from './speech.js'

// The default lets a screen be shown on its own, without voice.
const VoiceActionsContext = createContext({ screens: new Set(), announce() {} })
const VoiceContext = createContext(null)
export const useVoice = () => useContext(VoiceContext)

// Screens call this with their own handlers, such as { go_back: () => … }.
// A handler that is undefined does not apply at the moment.
export function useVoiceActions(actions) {
  const { screens } = useContext(VoiceActionsContext)
  const latest = useRef(actions)
  useEffect(() => { latest.current = actions })
  useEffect(() => {
    screens.add(latest)
    return () => { screens.delete(latest) }
  }, [screens])
}

// Screens call the returned function to speak first, such as when a result is ready.
// Nothing is said while voice is off or the user is talking.
export function useAnnounce() {
  const shared = useContext(VoiceActionsContext)
  return reply => shared.announce(reply)
}

// Long enough to read "You said" before the screen changes.
const readingTime = 700
const pause = () => new Promise(resolve => setTimeout(resolve, readingTime))
const quiet = { status: 'ready', heard: '', reply: null, silent: false }

// select changes the app language. App owns it, because it also saves the choice.
export default function VoiceProvider({ select, children }) {
  const { t: app, i18n: shown } = useTranslation()
  const { t } = useTranslation(undefined, { keyPrefix: 'voice' })
  const location = useLocation()
  const navigate = useNavigate()
  const assisted = isAssisted(location.pathname)
  // The language on screen. Work that waited for speech reads i18n.language, because this one can be out of date by then.
  const lang = shown.language
  const [shared] = useState(() => ({ screens: new Set(), announce() {} }))
  // Only read when something happens, so a change needs no new render.
  const [settings] = useState(() => ({ current: loadVoiceSettings() }))
  // Status: ready, listening, thinking, speaking or missed. silent means no voice was found for the reply.
  const [state, setState] = useState(quiet)
  const [explaining, setExplaining] = useState(false)
  // A new number makes every answer still on its way harmless.
  const turn = useRef(0)
  // What the last reply asked: numbered options, or a question whose yes runs a match.
  const pending = useRef({ options: [], question: null })
  const last = useRef(null)
  const toldNoVoice = useRef(new Set())
  const keepMode = useRef(null)
  const changedByVoice = useRef(false)
  const toldLimit = useRef(false)
  const userTurn = useRef(false)
  // Work that waited for speech must see the current screen, not the one it started on.
  const latest = useRef(null)
  useEffect(() => { latest.current = { assisted, path: basePath(location.pathname), search: location.search, navigate, select } })

  function reset() {
    turn.current += 1
    userTurn.current = false
    pending.current = { options: [], question: null }
    stop()
    setState(quiet)
  }

  function change(next) {
    settings.current = { ...settings.current, ...next }
    saveVoiceSettings(settings.current)
  }

  // A reply or a microphone in the old language makes no sense after a change by touch.
  // After a change by voice, the reply in the new language is about to follow.
  useEffect(() => () => {
    if (!changedByVoice.current) reset()
    changedByVoice.current = false
  }, [lang])
  useEffect(() => {
    // Chrome keeps talking after the page is closed or reloaded.
    window.addEventListener('pagehide', stop)
    return () => window.removeEventListener('pagehide', stop)
  }, [])

  // An older history entry may belong to the other mode.
  useEffect(() => {
    const wanted = keepMode.current
    keepMode.current = null
    if (wanted !== null && wanted !== assisted) {
      navigate({ pathname: modePath(basePath(location.pathname), wanted), search: location.search }, { replace: true })
    }
  }, [location])

  async function respond(reply, heard) {
    const id = turn.current
    const resting = reply?.missed ? 'missed' : 'ready'
    userTurn.current = false
    const aloud = settings.current.speak
    // A question stays open when the answer was not understood.
    if (!reply?.keep) pending.current = { options: reply?.options ?? [], question: reply?.question ?? null }
    if (reply && !reply.forget) last.current = reply
    if (!reply) return setState(quiet)
    setState({ status: aloud ? 'speaking' : resting, heard, reply, silent: false })
    if (!aloud) return
    const language = i18n.language
    const outcome = await speak(replyText(reply, i18n.t, language), { lang: language, rate: settings.current.rate })
    if (turn.current !== id) return
    const silent = outcome === 'noVoice' && !toldNoVoice.current.has(language)
    if (silent) toldNoVoice.current.add(language)
    setState({ status: resting, heard, reply, silent })
  }

  async function act(match, heard) {
    const id = turn.current
    const { path, search, assisted: mode, navigate: go, select: choose } = latest.current
    let changed = null
    const reply = runIntent(match, {
      path, search, assisted: mode, ...pending.current, last: last.current, rate: settings.current.rate, lang: i18n.language,
      navigate: (to, how) => {
        if (to === -1) keepMode.current = mode
        go(to, how)
      },
      setRate: rate => change({ rate }),
      firstLimit() {
        const first = !toldLimit.current
        // A note that was only shown still has to be spoken once.
        toldLimit.current = settings.current.speak
        return first
      },
      setLanguage: language => {
        changedByVoice.current = language !== i18n.language
        changed = choose(language)
      },
      // React Router numbers its own history entries from zero.
      canGoBack: window.history.state?.idx > 0,
      screen: intent => [...shared.screens].map(screen => screen.current[intent]).find(Boolean),
    })
    await changed
    if (turn.current === id) await respond(reply, heard)
  }

  async function hear() {
    const id = ++turn.current
    userTurn.current = true
    setState({ ...quiet, status: 'listening' })
    const outcome = await listen({ lang })
    if (turn.current !== id) return
    if (outcome.type !== 'heard') {
      return respond({ say: outcome.type, forget: true, keep: true, missed: outcome.type === 'silent' }, '')
    }
    setState({ ...quiet, status: 'thinking', heard: outcome.text })
    await pause()
    if (turn.current === id) await act(matchIntent(outcome.text, lang), outcome.text)
  }

  useEffect(() => {
    shared.announce = reply => {
      if (!settings.current.speak || userTurn.current) return
      turn.current += 1
      respond(reply, '')
    }
  })

  const voice = {
    ...state, supported: isSupported().listen, explaining, t,
    text: state.reply && replyText(state.reply, app, lang),
    choices: state.reply ? choicesOf({ ...state.reply, ...(state.reply.keep && pending.current) }) : [],
    press() {
      if (!settings.current.explained) setExplaining(true)
      else if (state.status === 'listening') reset()
      else hear()
    },
    // Accepting the message is the first use of the microphone, so spoken replies turn on with it.
    start() {
      change({ explained: true, speak: true })
      setExplaining(false)
      hear()
    },
    choose(match) {
      turn.current += 1
      stop()
      act(match, '')
    },
    close() {
      setExplaining(false)
      reset()
    },
  }

  return <VoiceActionsContext value={shared}>
    <VoiceContext value={voice}>{children}</VoiceContext>
  </VoiceActionsContext>
}
