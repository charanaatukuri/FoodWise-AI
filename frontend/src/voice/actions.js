import { limitNutrients } from '../dailyLimits.js'
import { modePath } from '../mode.js'
import { nextRate } from './settings.js'
import { allergenAnswer, compareAnswer, dateAnswer, namesLimit, nutrientAnswers, resultDetails, resultSummary, tooMuch, verdictAnswer } from './summaries.js'

// Maps each intent to an app action and returns the reply. say is a key in voiceLocales.js.
// An answer about a result has tell(t, lang) instead, so it can be shown again in another language.
// A reply may also have:
//   list, allergens    what to name in the text: example keys without say_, or allergen keys
//   button             the key of a button's words, when the text names one
//   ask                a question added after the text
//   options, question  matches to choose from by number, or the match that a yes runs
//   forget             "say that again" skips it
//   asks               it repeats an open question
//   missed, keep       nothing was understood, so an open question stays open
//   guess              the options are only likely actions, not an answer to a question
//
// app holds what the action needs:
//   path, search, assisted   the current screen, without /assisted, and the mode
//   navigate                 from React Router
//   canGoBack                true when the previous history entry belongs to FoodWise
//   screen(intent)           the handler that the current screen registered, if any
//   options, question, last  what the last reply asked, and the last reply worth repeating
//   lang, setLanguage, rate, setRate
//   firstLimit()             true once, for the first daily limit that is spoken

const answer = say => ({ say, forget: true })
const match = (intent, slots = {}) => ({ intent, slots })

// Several strings in a row, for guidance that a screen already shows.
// Titles have no full stop, so one is added: without it the voice runs two sentences together.
export const tellAll = (...keys) => ({
  tell: (t, lang) => keys.map(key => t(key).replace(/[^.!?…।]$/u, `$&${lang === 'hi' ? '।' : '.'}`)).join(' '),
})
const offer = options => ({ say: 'choose', options, forget: true })

function open(path, say, { path: current, assisted, navigate }) {
  if (path !== current) navigate(modePath(path, assisted))
  return { say }
}

// The scan and typing screens have steps inside them. Opening a new one would lose the packet without asking.
const packetOpen = ({ path, screen }) => ['/scan/ingredients', '/analyze/text'].includes(path) && screen('go_back')

// Every question about a packet needs a finished result.
function withResult(app, tell) {
  const current = app.screen('result')
  if (current) return tell(current())
  if (app.screen('loading')) return answer('text.loading')
  // Leaving the typing screen would lose what was typed, so it is never offered there.
  return packetOpen(app) || app.path === '/analyze/text' ? answer('notReady') : { say: 'noResult', forget: true, question: match('scan_label') }
}

// The doctor note follows the first limit only.
// A verdict has a longer note that also sends the user to a doctor, so it counts as the same one.
function withNote(limit, app, tell, text = 'voice.limitNote') {
  const note = limit && app.firstLimit()
  return { tell: (t, lang) => note ? `${tell(t, lang)} ${t(text)}` : tell(t, lang) }
}

// With two packets, the comparison is offered instead.
const offerNext = (app, ask, next) => app.screen('comparing')
  ? { ask: 'askCompare', question: match('compare') } : { ask, question: next }

const languageChoices = ['en', 'te', 'hi'].map(language => ({ intent: 'change_language', slots: { language } }))

// Each one must work on its screen.
const resultExamples = ['is_harmful', 'read_results', 'nutrient_sugars', 'too_much', 'compare']
const checkExamples = ['continue', 'go_back', 'go_home', 'repeat']
const examples = {
  '/': ['scan_label', 'type_label', 'my_allergies', 'slower'],
  '/scan/ingredients': ['scan_barcode', 'take_photo', 'continue', 'type_label', 'go_back'],
  '/my-allergies': ['add_allergy', 'scan_label', 'go_home', 'repeat'],
  '/voice-settings': ['slower', 'faster', 'go_back', 'go_home'],
}

// What the user most likely wants on this screen, at most four. Each one must work there.
function likely({ path, screen }) {
  const next = screen('continue') && 'continue'
  const list = screen('result') ? ['is_harmful', 'read_results', 'too_much', 'compare']
    : screen('loading') ? ['go_back', 'go_home', 'help']
      : packetOpen({ path, screen }) ? [next, 'go_back', 'go_home', 'help']
        : path === '/scan/ingredients' ? (screen('rotate') ? [next, 'take_photo', 'rotate', 'type_label'] : ['scan_barcode', 'take_photo', 'type_label', 'go_home'])
          : path === '/analyze/text' ? [next, 'go_home', 'change_language']
            : path === '/' ? ['scan_label', 'type_label', 'my_allergies', 'change_language']
              : ['scan_label', 'go_home', 'change_language']
  return list.filter(Boolean).map(intent => match(intent))
}

const actions = {
  // Something was heard, but not enough to act on. guesses are the actions that fit some of the words.
  partly(app, { guesses = [] }) {
    if (app.question) return { say: 'pressAnswer', asks: true, forget: true, keep: true, missed: true }
    const asked = app.options.length > 0 && !app.guess
    const all = [...guesses, ...likely(app)].filter((one, index, list) => list.findIndex(({ intent }) => intent === one.intent) === index)
    return { say: 'partly', options: asked ? app.options : all.slice(0, 4), guess: !asked, forget: true, missed: true }
  },
  // Two tries in a row were silent, so the user chooses by number instead.
  // A question that is still open comes first.
  stuck(app) {
    if (app.question) return { say: 'pressAnswer', asks: true, forget: true, keep: true, missed: true }
    const asked = app.options.length > 0 && !app.guess
    return { say: 'stuck', options: asked ? app.options : likely(app), guess: !asked, forget: true, missed: true }
  },
  voice_settings: app => open('/voice-settings', 'openedSettings', app),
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
  // "What is in this food?" is answered by an open result.
  scan_label(app, { about }) {
    if (about && app.screen('result')) return actions.read_results(app)
    if (packetOpen(app)) return { say: 'packetOpen' }
    return { ...open('/scan/ingredients', 'openedScan', app), question: match('scan_barcode') }
  },
  // The camera reads a barcode by itself. A label photo needs a tap, because browsers open the phone camera only for one.
  scan_barcode(app) {
    const start = app.screen('scan_barcode')
    if (!start) return actions.scan_label(app, {})
    start()
    return { say: 'ui.barcodeStarting' }
  },
  // The screen moves to its photo button and returns the words on it, or null when it has no room.
  take_photo(app) {
    const point = app.screen('take_photo')
    if (!point) return actions.scan_label(app, {})
    const button = point()
    return button ? { say: 'pressPhoto', button } : { say: 'photosFull' }
  },
  retake(app) {
    const again = app.screen('retake')
    if (!again) return app.screen('take_photo') ? actions.take_photo(app) : answer('notHere')
    const { say, button } = again()
    return { say, button }
  },
  rotate({ screen }, { side }) {
    const turn = screen('rotate')
    if (!turn) return answer(screen('take_photo') ? 'noPhoto' : 'notHere')
    turn(side === 'left' ? -90 : 90)
    return { say: 'rotated' }
  },
  compare(app) {
    const compare = app.screen('compare')
    if (compare) {
      const packets = compare()
      return packets ? { tell: t => compareAnswer(packets.first, packets.second, t) } : { say: 'compareStarted', question: match('scan_barcode') }
    }
    if (app.screen('loading')) return answer('text.loading')
    if (app.screen('kept')) return tellAll('text.compareKept', 'text.compareAddSecond')
    if (packetOpen(app) || app.path === '/analyze/text') return answer('notReady')
    return { say: 'compareFirst', question: match('scan_barcode') }
  },
  // rest comes from the question after the verdict.
  read_results: (app, { rest } = {}) => withResult(app, ({ result, allergies }) => ({
    ...withNote(true, app, (t, lang) => resultSummary(result, allergies, t, lang, rest), 'text.verdictNote'),
    ...offerNext(app, 'askDetails', match('read_details')),
  })),
  // Also spoken by itself when a result opens.
  is_harmful: app => withResult(app, ({ result, allergies }) => ({
    ...withNote(true, app, (t, lang) => verdictAnswer(result, allergies, t, lang), 'text.verdictNote'),
    ...offerNext(app, 'askMore', match('read_results', { rest: true })),
  })),
  read_details: app => withResult(app, ({ result }) => ({ tell: (t, lang) => resultDetails(result, t, lang) })),
  ask_nutrient: (app, { nutrients }) => withResult(app, ({ result }) =>
    withNote(namesLimit(result, nutrients), app, (t, lang) => nutrientAnswers(result, nutrients, t, lang))),
  // This answer names every limit, also when the packet has none of a nutrient.
  too_much: app => withResult(app, ({ result }) => withNote(namesLimit(result, [...limitNutrients, 'sugars']), app, (t, lang) => tooMuch(result, t, lang))),
  allergens: (app, { allergens }) => withResult(app, ({ result }) => ({ tell: (t, lang) => allergenAnswer(result, allergens, t, lang) })),
  // Also answers "is this fresh?", because the printed dates are all that FoodWise can read about it.
  expiry_date: app => app.screen('result') ? withResult(app, ({ result }) => ({ tell: (t, lang) => dateAnswer(result, t, lang) })) : answer('datesFromLabel'),
  type_label(app) {
    const type = app.screen('type_label')
    if (!type) return packetOpen(app) ? { say: 'packetOpen' } : open('/analyze/text', 'openedType', app)
    type()
    return { say: 'openedType' }
  },
  my_allergies(app, { allergens }) {
    const reply = open('/my-allergies', 'openedAllergies', app)
    // Nothing is saved before the user says yes.
    return allergens ? { say: 'confirmAllergies', allergens, question: match('save_allergies', { allergens }) } : reply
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
  help: ({ path, lang, screen }) => ({ say: 'help', list: screen('result') ? resultExamples : packetOpen({ path, screen }) ? checkExamples : examples[path] ?? ['go_back', 'go_home', 'scan_label', lang === 'te' ? 'language_hi' : 'language_te'] }),
  stop: () => null,
  repeat: ({ last }) => last ?? answer('nothingToRepeat'),
  continue({ screen }) {
    const step = screen('continue')
    if (!step) return answer('notHere')
    // A screen that cannot go on returns the string that says why.
    return { say: step() ?? 'continuing' }
  },
  yes(app) {
    if (app.question) return runIntent(app.question, app)
    return app.options.length ? offer(app.options) : answer('noQuestion')
  },
  no: ({ options, question }) => answer(options.length || question ? 'okay' : 'noQuestion'),
  // Says plainly what FoodWise cannot do yet.
  alternatives: ({ screen }) => screen('result')
    ? { say: 'alternativesCompare', question: match('compare') } : { say: 'alternativesLimit' },
}

// Returns null when there is nothing to say.
export function runIntent({ intent, slots, options, guesses }, app) {
  if (intent === 'unclear') return options.length ? offer(options) : actions.partly(app, { guesses })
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
  if (intent === 'ask_nutrient') return `say_nutrient_${slots.nutrients[0]}`
  return intent === 'change_language' && slots.language ? `language_${slots.language}` : `say_${intent}`
}

// The buttons shown under a reply: [{ match, label, number? }].
export function choicesOf({ options = [], question }) {
  if (question) return ['yes', 'no'].map(intent => ({ match: { intent, slots: {} }, label: intent }))
  return options.map((match, index) => ({ match, label: labelOf(match), number: index + 1 }))
}

// The same text is shown and spoken. t reads every string, so voice uses the words that the screen shows.
// Only the numbered list is left out when shown, because the buttons below it say the same and must fit on a phone.
export function replyText(reply, t, lang, shown = false) {
  const join = (names, type) => new Intl.ListFormat(lang === 'en' ? 'en-GB' : lang, { type }).format(names)
  const list = reply.allergens ? join(reply.allergens.map(key => t(`text.${key}`)), 'conjunction')
    : join((reply.list ?? []).map(key => `“${t(`voice.say_${key}`)}”`), 'disjunction')
  const text = reply.tell ? reply.tell(t, lang) : t(reply.say.includes('.') ? reply.say : `voice.${reply.say}`,
    { list, barcode: t('ui.scanBarcode'), photos: t(reply.button ?? 'ui.browse'), analyze: t('ui.analyze') })
  if (reply.ask) return `${text} ${t(`voice.${reply.ask}`)}`
  if (!reply.options?.length) return text
  if (shown) return reply.say === 'choose' ? t('voice.whichOne') : text
  const choices = join(choicesOf(reply).map(({ label, number }) => t(`voice.choice${number}`, { name: t(`voice.${label}`) })), 'disjunction')
  return [reply.say !== 'choose' && text, t('voice.choose', { list: choices })].filter(Boolean).join(' ')
}
