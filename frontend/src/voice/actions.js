import { modePath } from '../mode.js'

// Maps each intent to an app action and returns the reply: { say, list?, options?, forget?, missed? }.
// say is a key in voiceLocales.js. list and options are intents, named by their say_ strings.
// forget marks a reply that "say that again" should skip.
//
// app holds what the action needs:
//   path, assisted   the current screen, without /assisted, and the mode
//   navigate         from React Router
//   canGoBack        true when the previous history entry belongs to FoodWise
//   screen(intent)   the handler that the current screen registered, if any
//   options          the choices offered by the last reply
//   last             the last reply worth repeating

const answer = say => ({ say, forget: true })
const offer = options => ({ say: 'choose', options, forget: true })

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
  help: ({ path }) => ({ say: 'help', list: path === '/' ? ['repeat', 'stop', 'help'] : ['go_home', 'go_back', 'repeat', 'stop'] }),
  stop: () => null,
  repeat: ({ last }) => last ?? answer('nothingToRepeat'),
  continue({ screen }) {
    const step = screen('continue')
    if (!step) return answer('notHere')
    step()
    return { say: 'continuing' }
  },
  yes: ({ options }) => options.length ? offer(options) : answer('noQuestion'),
  no: ({ options }) => answer(options.length ? 'okay' : 'noQuestion'),
  // These three say plainly what FoodWise cannot do yet.
  check_freshness: () => ({ say: 'freshnessLimit' }),
  expiry_date: () => ({ say: 'expiryLimit' }),
  alternatives: () => ({ say: 'alternativesLimit' }),
}

// Returns null when there is nothing to say.
export function runIntent({ intent, slots, options }, app) {
  if (intent === 'unclear') return options.length ? offer(options) : { say: 'notCaught', forget: true, missed: true }
  if (intent === 'number') {
    const chosen = app.options[slots.number - 1]
    return chosen ? actions[chosen](app) : answer('noQuestion')
  }
  return actions[intent](app)
}

// The same text is shown and spoken. t reads the voice strings.
export function replyText(reply, t, lang) {
  const names = (reply.list ?? reply.options ?? []).map(intent => t(`say_${intent}`))
  const list = new Intl.ListFormat(lang === 'en' ? 'en-GB' : lang, { type: 'disjunction' }).format(names.map(name => `“${name}”`))
  return t(reply.say, { list, one: names[0], two: names[1] })
}
