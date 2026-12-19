import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import i18n from 'i18next'
import { useTranslation } from 'react-i18next'
import { basePath, isAssisted, modePath } from '../mode.js'
import { choicesOf, replyText, runIntent } from './actions.js'
import { matchHeard } from './intents.js'
import { loadVoiceSettings, mayListenForAnswer, saveVoiceSettings } from './settings.js'
import { chime, isSupported, listen, longestAnswer, speak, stop } from './speech.js'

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
// { ready: true } instead of a reply means that a result opened. Its verdict is then read.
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
  // preferences is what the settings screen shows. Work that waited for speech reads the ref, which is never out of date.
  const [preferences, setPreferences] = useState(() => loadVoiceSettings())
  const settings = useRef(preferences)
  // Status: ready, opening, listening, thinking, speaking or missed. answering: the microphone opened by itself. silent means no voice was found for the reply.
  const [state, setState] = useState(quiet)
  const [explaining, setExplaining] = useState(false)
  // A new number makes every answer still on its way harmless.
  const turn = useRef(0)
  // What the last reply asked: numbered options, or a question whose yes runs a match.
  const pending = useRef({ options: [], question: null })
  // Tries in a row that were not understood.
  const misses = useRef(0)
  // The microphone never opens by itself before the user has pressed it once on this page.
  const pressed = useRef(false)
  // True while the microphone is open without a press.
  const answerOpen = useRef(false)
  // Answers in a row that were heard without a press and not understood.
  const tries = useRef(0)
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
    setPreferences(settings.current)
    return saveVoiceSettings(settings.current)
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

  // A microphone that opened by itself closes when the user goes to another tab or page.
  useEffect(() => {
    const leave = () => { if (document.hidden && answerOpen.current) stop() }
    document.addEventListener('visibilitychange', leave)
    return () => document.removeEventListener('visibilitychange', leave)
  }, [])
  useEffect(() => { if (answerOpen.current) stop() }, [location])

  // An older history entry may belong to the other mode.
  useEffect(() => {
    const wanted = keepMode.current
    keepMode.current = null
    if (wanted !== null && wanted !== assisted) {
      navigate({ pathname: modePath(basePath(location.pathname), wanted), search: location.search }, { replace: true })
    }
  }, [location])

  async function respond(reply, heard, aloud = settings.current.speak) {
    const id = turn.current
    const resting = reply?.missed ? 'missed' : 'ready'
    userTurn.current = false
    // A question stays open when the answer was not understood.
    if (!reply?.keep) pending.current = { options: reply?.options ?? [], question: reply?.question ?? null, guess: reply?.guess }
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
    if (isSupported().listen && mayListenForAnswer(settings.current,
      { reply, spoken: outcome === 'done', pressed: pressed.current, visible: !document.hidden, tries: tries.current })) await hearAnswer({ status: resting, heard, reply, silent })
  }

  // Opens the microphone for the answer to a question that FoodWise has just asked. The question stays on screen.
  async function hearAnswer(asked) {
    const id = ++turn.current
    userTurn.current = true
    const show = (status, heard) => { if (turn.current === id) setState({ ...asked, status, heard, answering: true }) }
    show('opening', '')
    answerOpen.current = true
    const outcome = await listen({ lang: i18n.language, longest: longestAnswer, onOpen: () => { chime(); show('listening', '') }, onText: heard => show('listening', heard) })
    answerOpen.current = false
    if (turn.current !== id) return
    userTurn.current = false
    // No answer is no mistake. The question and its buttons stay.
    if (outcome.type !== 'heard') return setState(asked)
    const match = matchHeard(outcome.texts, i18n.language, Boolean(pending.current.question))
    tries.current = match.intent === 'unclear' ? tries.current + 1 : 0
    await take(match, outcome.text)
  }

  // Shows what was heard for a moment, then acts on it.
  async function take(match, heard) {
    const id = turn.current
    userTurn.current = true
    setState({ ...quiet, status: 'thinking', heard })
    await pause()
    if (turn.current === id) await act(match, heard)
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
    const language = i18n.language
    pressed.current = true
    tries.current = 0
    userTurn.current = true
    // "Speak now" is shown only when the microphone is open. Edge needs up to a second, and words before that are lost.
    setState({ ...quiet, status: 'opening' })
    const show = heard => { if (turn.current === id) setState({ ...quiet, status: 'listening', heard }) }
    const outcome = await listen({ lang: language, onOpen: () => show(''), onText: show })
    if (turn.current !== id) return
    const match = outcome.type === 'heard' ? matchHeard(outcome.texts, language, Boolean(pending.current.question)) : null
    // Words that were not understood get choices at once. Only silence needs a second try.
    const missed = outcome.type === 'silent'
    misses.current = missed ? misses.current + 1 : 0
    const stuck = misses.current > 1 && { intent: 'stuck', slots: {} }
    if (!match) {
      if (stuck) return act(stuck, '')
      return respond({ say: outcome.type, forget: true, keep: true, missed: outcome.type === 'silent' }, '')
    }
    await take(match, outcome.text)
  }

  useEffect(() => {
    shared.announce = reply => {
      const { enabled, speak: aloud, autoRead } = settings.current
      if (!enabled || !aloud || userTurn.current) return
      const id = ++turn.current
      if (!reply.ready) return respond(reply, '')
      // The result is not on the screen yet, and only the screen can hand it over.
      pause().then(() => { if (turn.current === id) act({ intent: autoRead ? 'read_results' : 'is_harmful', slots: {} }, '') })
    }
  })

  const voice = {
    ...state, supported: isSupported().listen, explaining, t,
    asking: Boolean(state.reply && (state.reply.question || (state.reply.keep && pending.current.question))),
    text: state.reply && replyText(state.reply, app, lang, true),
    choices: state.reply ? choicesOf({ ...state.reply, ...(state.reply.keep && pending.current) }) : [],
    preferences,
    // Turning voice off also ends anything it is doing.
    configure(next) {
      if (next.enabled === false || (next.autoAnswer === false && state.answering)) {
        setExplaining(false)
        reset()
      }
      return change(next)
    },
    // Pressing the example asks for speech, so it is heard even before the first use of the microphone.
    example() {
      turn.current += 1
      respond({ say: 'example', forget: true }, '', true)
    },
    press() {
      if (!settings.current.explained) setExplaining(true)
      else if (['opening', 'listening'].includes(state.status)) {
        if (!state.answering) return reset()
        // Closes the microphone, but not the question.
        turn.current += 1
        userTurn.current = false
        stop()
        setState({ ...state, status: 'ready', heard: '', answering: false })
      }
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
      misses.current = 0
      stop()
      act(match, '')
    },
    close() {
      misses.current = 0
      setExplaining(false)
      reset()
    },
  }

  return <VoiceActionsContext value={shared}>
    <VoiceContext value={voice}>{children}</VoiceContext>
  </VoiceActionsContext>
}
