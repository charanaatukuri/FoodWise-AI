import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { textAnalysisLocale } from './textAnalysisLocales.js'
import { uiLocale } from './uiLocales.js'
import { voiceLocale } from './voiceLocales.js'

export const languages = { en: 'English', te: 'తెలుగు', hi: 'हिन्दी' }

const en = {
  choose: 'Choose your language',
  assistedTitle: 'How can we help?', assistedIntro: 'Choose one of the options below.',
  assisted: 'Assisted mode', home: 'Home',
  help: 'Help', helpText: 'A clear, well-lit label photo is easiest to review.',
  tryAgain: 'Check again',
  checking: 'Checking service…',
  invalidImage: 'The image could not be read. Try a clear JPEG, PNG or WebP.',
  tooLarge: 'The upload is too large. Choose smaller photos.',
  unavailable: 'The analysis service is unavailable. Try again shortly.',
  busy: 'The service is temporarily busy. Try again shortly.',
  timeout: 'The request timed out. Try sending the photos again.',
  sendError: 'The photos could not be sent. Check your connection and try again.',
  skip: 'Skip to content',
}

const te = {
  choose: 'మీ భాషను ఎంచుకోండి',
  assistedTitle: 'మీకు ఎలా సహాయపడగలం?', assistedIntro: 'కింది ఎంపికల్లో ఒకదాన్ని ఎంచుకోండి.',
  assisted: 'సహాయక విధానం', home: 'హోమ్',
  help: 'సహాయం', helpText: 'మంచి వెలుతురులో స్పష్టంగా తీసిన లేబుల్ ఫోటోను ఉపయోగించండి.',
  tryAgain: 'మళ్లీ తనిఖీ చేయండి',
  checking: 'సేవను తనిఖీ చేస్తున్నాము…',
  invalidImage: 'చిత్రాన్ని చదవలేకపోయాము. స్పష్టమైన JPEG, PNG లేదా WebP ఫోటోను పంపండి.',
  tooLarge: 'ఫైళ్లు చాలా పెద్దవి. చిన్న ఫోటోలను ఎంచుకోండి.',
  unavailable: 'విశ్లేషణ సేవ అందుబాటులో లేదు. కొద్దిసేపటికి మళ్లీ ప్రయత్నించండి.',
  busy: 'సేవ ప్రస్తుతం బిజీగా ఉంది. కొద్దిసేపటికి మళ్లీ ప్రయత్నించండి.',
  timeout: 'సమయం ముగిసింది. ఫోటోలను మళ్లీ పంపండి.',
  sendError: 'ఫోటోలు పంపలేకపోయాము. కనెక్షన్‌ను తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
  skip: 'ప్రధాన విషయానికి వెళ్లండి',
}

const hi = {
  choose: 'अपनी भाषा चुनें',
  assistedTitle: 'हम आपकी कैसे मदद करें?', assistedIntro: 'नीचे दिए विकल्पों में से एक चुनें।',
  assisted: 'सहायता मोड', home: 'होम',
  help: 'सहायता', helpText: 'अच्छी रोशनी में ली गई साफ़ लेबल फ़ोटो इस्तेमाल करें।',
  tryAgain: 'फिर जाँचें',
  checking: 'सेवा की जाँच हो रही है…',
  invalidImage: 'चित्र पढ़ा नहीं जा सका। साफ़ JPEG, PNG या WebP फ़ोटो आज़माएँ।',
  tooLarge: 'अपलोड बहुत बड़ा है। छोटी फ़ोटो चुनें।',
  unavailable: 'विश्लेषण सेवा उपलब्ध नहीं है। थोड़ी देर में फिर कोशिश करें।',
  busy: 'सेवा अभी व्यस्त है। थोड़ी देर में फिर कोशिश करें।',
  timeout: 'समय सीमा पार हो गई। फ़ोटो फिर भेजें।',
  sendError: 'फ़ोटो भेजी नहीं जा सकीं। कनेक्शन जाँचें और फिर कोशिश करें।',
  skip: 'मुख्य सामग्री पर जाएँ',
}

export const queryLocale = () => {
  const candidate = new URLSearchParams(window.location.search).get('lang')
  return Object.hasOwn(languages, candidate) ? candidate : null
}

export const savedLocale = () => {
  try {
    const candidate = localStorage.getItem('foodwise.locale')
    return Object.hasOwn(languages, candidate) ? candidate : null
  } catch {
    return null
  }
}

i18n.use(initReactI18next).init({
  lng: queryLocale() || savedLocale() || 'en',
  fallbackLng: 'en',
  resources: {
    en: { translation: { ...en, text: textAnalysisLocale('en'), ui: uiLocale('en'), voice: voiceLocale('en') } },
    te: { translation: { ...te, text: textAnalysisLocale('te'), ui: uiLocale('te'), voice: voiceLocale('te') } },
    hi: { translation: { ...hi, text: textAnalysisLocale('hi'), ui: uiLocale('hi'), voice: voiceLocale('hi') } },
  },
  interpolation: { escapeValue: false },
})
