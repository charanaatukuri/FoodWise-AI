import { modePath } from '../mode.js'
import { nextRate } from './settings.js'

// Maps each intent to an app action and returns the reply. say is a key in voiceLocales.js.
// A reply may also have:
//   list, allergens    what to name in the text: example keys without say_, or allergen keys
//   options, question  matches to choose from by number, or the match that a yes runs
//   forget             "say that again" skips it
//   missed, keep       nothing was understood, so an open question stays open
//
// app holds what the action needs:
//   path, search, assisted   the current screen, without /assisted, and the mode
//   navigate                 from React Router
//   canGoBack                true when the previous history entry belongs to FoodWise
//   screen(intent)           the handler that the current screen registered, if any
//   options, question, last  what the last reply asked, and the last reply worth repeating
//   lang, setLanguage, rate, setRate

const answer = say => ({ say, forget: true })
const offer = options => ({ say: 'choose', options, forget: true })

function open(path, say, { path: current, assisted, navigate }) {
  if (path !== current) navigate(modePath(path, assisted))
  return { say }
}

// The scan and typing screens have steps inside them. Opening a new one would lose the packet without asking.
const packetOpen = ({ path, screen }) => ['/scan/ingredients', '/analyze/text'].includes(path) && screen('go_back')

const languageChoices = ['en', 'te', 'hi'].map(language => ({ intent: 'change_language', slots: { language } }))

// Each one must work on its screen.
const examples = {
  '/': ['scan_label', 'check_freshness', 'my_allergies', 'slower'],
  '/scan/ingredients': ['go_back', 'type_label', 'go_home', 'repeat'],
  '/my-allergies': ['add_allergy', 'scan_label', 'go_home', 'repeat'],
}

const actions = {
  go_home({ path, assisted, navigate }) {
    if (path === '/') return { say: 'alreadyHome' }
    navigate(modePath('/', assisted))
    return { say: 'openedHome' }
  },
  // A step inside the screen comes first, so photos and text are not lost.
  go_back({ path, assisted, navigate, canGoBack, screen }) {
    const step = screen('go_back')
    if (step) step()
    else if (canGoBack) navigate(-1)
    else if (path !== '/') navigate(modePath('/', assisted))
    else return { say: 'alreadyHome' }
    return { say: 'wentBack' }
  },
  scan_label: app => packetOpen(app) ? { say: 'packetOpen' } : open('/scan/ingredients', 'openedScan', app),
  type_label(app) {
    const type = app.screen('type_label')
    if (!type) return packetOpen(app) ? { say: 'packetOpen' } : open('/analyze/text', 'openedType', app)
    type()
    return { say: 'openedType' }
  },
  // FoodWise has no freshness model yet, so the screen opens with a plain warning.
  check_freshness: app => open('/scan/freshness', 'freshnessLimit', app),
  my_allergies(app, { allergens }) {
    const reply = open('/my-allergies', 'openedAllergies', app)
    // Nothing is saved before the user says yes.
    return allergens ? { say: 'confirmAllergies', allergens, question: { intent: 'save_allergies', slots: { allergens } } } : reply
  },
  save_allergies({ screen }, { allergens }) {
    const save = screen('save_allergies')
    if (!save) return answer('notHere')
    return save(allergens) ? { say: 'savedAllergies', allergens } : { say: 'ui.allergiesNotSaved' }
  },
  change_language({ setLanguage }, { language }) {
    if (!language) return { say: 'chooseLanguage', options: languageChoices, forget: true }
    setLanguage(language)
    return { say: 'languageChanged' }
  },
  assisted_mode({ path, search, navigate, assisted }, { on }) {
    if (on !== assisted) navigate({ pathname: modePath(path, on), search }, { replace: true })
    return { say: on ? 'assistedOn' : 'assistedOff' }
  },
  speech_speed({ rate, setRate }, { speed }) {
    const next = nextRate(rate, speed)
    if (next === null) return { say: speed === 'slower' ? 'speedSlowest' : 'speedFastest' }
    setRate(next)
    return { say: { slower: 'speedSlower', faster: 'speedFaster', normal: 'speedNormal' }[speed] }
  },
  help: ({ path, lang }) => ({ say: 'help', list: examples[path] ?? ['go_back', 'go_home', 'scan_label', lang === 'te' ? 'language_hi' : 'language_te'] }),
  stop: () => null,
  repeat: ({ last }) => last ?? answer('nothingToRepeat'),
  continue({ screen }) {
    const step = screen('continue')
    if (!step) return answer('notHere')
    step()
    return { say: 'continuing' }
  },
  yes(app) {
    if (app.question) return runIntent(app.question, app)
    return app.options.length ? offer(app.options) : answer('noQuestion')
  },
  no: ({ options, question }) => answer(options.length || question ? 'okay' : 'noQuestion'),
  // These two say plainly what FoodWise cannot do yet.
  expiry_date: () => ({ say: 'expiryLimit' }),
  alternatives: () => ({ say: 'alternativesLimit' }),
}

// Returns null when there is nothing to say.
export function runIntent({ intent, slots, options }, app) {
  if (intent === 'unclear') return options.length ? offer(options) : { say: 'notCaught', forget: true, keep: true, missed: true }
  if (intent === 'number') {
    const chosen = app.options[slots.number - 1]
    return chosen ? runIntent(chosen, app) : answer('noQuestion')
  }
  return actions[intent](app, slots)
}

// The key of the words that name a match.
function labelOf({ intent, slots }) {
  if (intent === 'speech_speed') return slots.speed === 'normal' ? 'say_normal_speed' : `say_${slots.speed}`
  if (intent === 'assisted_mode') return slots.on ? 'say_assisted_on' : 'say_assisted_off'
  return intent === 'change_language' && slots.language ? `language_${slots.language}` : `say_${intent}`
}

// The buttons shown under a reply: [{ match, label, number? }].
export function choicesOf({ options = [], question }) {
  if (question) return ['yes', 'no'].map(intent => ({ match: { intent, slots: {} }, label: intent }))
  return options.map((match, index) => ({ match, label: labelOf(match), number: index + 1 }))
}

// The same text is shown and spoken. t reads every string, so voice uses the words that the screen shows.
export function replyText(reply, t, lang) {
  const join = (names, type) => new Intl.ListFormat(lang === 'en' ? 'en-GB' : lang, { type }).format(names)
  const list = reply.allergens ? join(reply.allergens.map(key => t(`text.${key}`)), 'conjunction')
    : join((reply.list ?? []).map(key => `“${t(`voice.say_${key}`)}”`), 'disjunction')
  const text = t(reply.say.includes('.') ? reply.say : `voice.${reply.say}`,
    { list, barcode: t('ui.scanBarcode'), photos: t('ui.browse'), analyze: t('ui.analyze') })
  if (!reply.options?.length) return text
  const choices = join(choicesOf(reply).map(({ label, number }) => t(`voice.choice${number}`, { name: t(`voice.${label}`) })), 'disjunction')
  return [reply.say !== 'choose' && text, t('voice.choose', { list: choices })].filter(Boolean).join(' ')
}
