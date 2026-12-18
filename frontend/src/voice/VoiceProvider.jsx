import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { basePath, isAssisted, modePath } from '../mode.js'
import { replyText, runIntent } from './actions.js'
import { matchIntent } from './intents.js'
import { loadVoiceSettings, saveVoiceSettings } from './settings.js'
import { isSupported, listen, speak, stop } from './speech.js'

const VoiceActionsContext = createContext(null)
const VoiceContext = createContext(null)
export const useVoice = () => useContext(VoiceContext)

// Screens call this with their own handlers, such as { go_back: () => … }.
// A handler that is undefined does not apply at the moment.
export function useVoiceActions(actions) {
  const screens = useContext(VoiceActionsContext)
  const latest = useRef(actions)
  useEffect(() => { latest.current = actions })
  useEffect(() => {
    screens.add(latest)
    return () => { screens.delete(latest) }
  }, [screens])
}

// Long enough to read "You said" before the screen changes.
const readingTime = 700
const pause = () => new Promise(resolve => setTimeout(resolve, readingTime))
const quiet = { status: 'ready', heard: '', reply: null, silent: false }

export default function VoiceProvider({ children }) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'voice' })
  const location = useLocation()
  const navigate = useNavigate()
  const assisted = isAssisted(location.pathname)
  const lang = i18n.language
  const [screens] = useState(() => new Set())
  const [settings, setSettings] = useState(() => loadVoiceSettings())
  // Status: ready, listening, thinking, speaking or missed. silent means no voice was found for the reply.
  const [state, setState] = useState(quiet)
  const [explaining, setExplaining] = useState(false)
  // A new number makes every answer still on its way harmless.
  const turn = useRef(0)
  const options = useRef([])
  const last = useRef(null)
  const toldNoVoice = useRef(new Set())
  const keepMode = useRef(null)
  // Work that waited for speech must see the current screen, not the one it started on.
  const latest = useRef(null)
  useEffect(() => { latest.current = { t, lang, assisted, path: basePath(location.pathname), navigate } })

  function reset() {
    turn.current += 1
    options.current = []
    stop()
    setState(quiet)
  }

  // A reply or a microphone in the old language makes no sense after a change.
  useEffect(() => reset, [lang])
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

  async function respond(reply, heard, aloud) {
    const id = turn.current
    const resting = reply?.missed ? 'missed' : 'ready'
    options.current = reply?.options ?? []
    if (reply && !reply.forget) last.current = reply
    if (!reply) return setState(quiet)
    setState({ status: aloud ? 'speaking' : resting, heard, reply, silent: false })
    if (!aloud) return
    const { t: say, lang: language } = latest.current
    const outcome = await speak(replyText(reply, say, language), { lang: language })
    if (turn.current !== id) return
    const silent = outcome === 'noVoice' && !toldNoVoice.current.has(language)
    if (silent) toldNoVoice.current.add(language)
    setState({ status: resting, heard, reply, silent })
  }

  function act(match, heard, aloud) {
    const { path, assisted: mode, navigate: go } = latest.current
    return respond(runIntent(match, {
      path, assisted: mode, options: options.current, last: last.current,
      navigate: to => {
        if (to === -1) keepMode.current = mode
        go(to)
      },
      // React Router numbers its own history entries from zero.
      canGoBack: window.history.state?.idx > 0,
      screen: intent => [...screens].map(screen => screen.current[intent]).find(Boolean),
    }), heard, aloud)
  }

  async function hear(aloud) {
    const id = ++turn.current
    setState({ ...quiet, status: 'listening' })
    const outcome = await listen({ lang })
    if (turn.current !== id) return
    if (outcome.type !== 'heard') {
      return respond({ say: outcome.type, forget: true, missed: outcome.type === 'silent' }, '', aloud)
    }
    setState({ ...quiet, status: 'thinking', heard: outcome.text })
    await pause()
    if (turn.current === id) await act(matchIntent(outcome.text, lang), outcome.text, aloud)
  }

  const voice = {
    ...state, supported: isSupported().listen, explaining, t,
    text: state.reply && replyText(state.reply, t, lang),
    press() {
      if (!settings.explained) setExplaining(true)
      else if (state.status === 'listening') reset()
      else hear(settings.speak)
    },
    // Accepting the message is the first use of the microphone, so spoken replies turn on with it.
    start() {
      const next = { explained: true, speak: true }
      saveVoiceSettings(next)
      setSettings(next)
      setExplaining(false)
      hear(true)
    },
    choose(intent) {
      turn.current += 1
      stop()
      act({ intent, slots: {} }, '', settings.speak)
    },
    close() {
      setExplaining(false)
      reset()
    },
  }

  return <VoiceActionsContext value={screens}>
    <VoiceContext value={voice}>{children}</VoiceContext>
  </VoiceActionsContext>
}
