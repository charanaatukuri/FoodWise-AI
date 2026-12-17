import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { textAnalysisLocale } from './textAnalysisLocales.js'

export const languages = { en: 'English', te: 'తెలుగు', hi: 'हिन्दी' }

const en = {
  choose: 'Choose your language', title: 'Know what you eat.',
  intro: 'Start with a food label or check which freshness tools are available.',
  assistedTitle: 'How can we help?', assistedIntro: 'Choose one of the options below.',
  label: 'Scan packaged food', labelHelp: 'Upload a clear photo of the package label.',
  fresh: 'Check food freshness', freshHelp: 'See the status of the produce scanner.',
  assisted: 'Assisted mode', standard: 'Standard home', language: 'Language', home: 'Home',
  help: 'Help', helpText: 'A clear, well-lit label photo is easiest to review.',
  voice: 'Speak to FoodWise', voiceLater: 'Voice assistance is planned. You can use the buttons on this page.',
  photo: 'Label photos', uploadHelp: 'Choose up to three JPEG, PNG or WebP photos, each under 5 MiB.',
  upload: 'Send photos', uploading: 'Sending photos…', tryAgain: 'Check again',
  checking: 'Checking service…', ready: 'Demo service ready', offline: 'Demo service unavailable',
  ocrTitle: 'Recognized text', ocrReview: 'Check the text against the label.', ocrEmpty: 'No text recognized. Try a clearer photo.', mockTitle: 'Mock result', mockText: 'Your upload reached the demo service. The text below is a fixed example and does not describe your photo.',
  fixture: 'Example snack · Sample label text', freshLater: 'Freshness scanning is planned. This screen does not analyze produce.',
  badFiles: 'Choose 1–3 JPEG, PNG or WebP files, each up to 5 MiB.',
  invalidImage: 'The image could not be read. Try a clear JPEG, PNG or WebP.',
  tooLarge: 'The upload is too large. Choose smaller photos.',
  unavailable: 'The analysis service is unavailable. Try again shortly.',
  busy: 'The service is temporarily busy. Try again shortly.',
  timeout: 'The request timed out. Try sending the photos again.',
  sendError: 'The photos could not be sent. Check your connection and try again.',
  skip: 'Skip to content',
}

const te = {
  choose: 'మీ భాషను ఎంచుకోండి', title: 'మీరు తినే ఆహారం గురించి తెలుసుకోండి.',
  intro: 'ఆహార లేబుల్‌ను పంపండి లేదా తాజాదనం సాధనం స్థితిని చూడండి.',
  assistedTitle: 'మీకు ఎలా సహాయపడగలం?', assistedIntro: 'కింది ఎంపికల్లో ఒకదాన్ని ఎంచుకోండి.',
  label: 'ప్యాక్ చేసిన ఆహారాన్ని స్కాన్ చేయండి', labelHelp: 'ప్యాకెట్ లేబుల్ స్పష్టమైన ఫోటోను పంపండి.',
  fresh: 'తాజాదనాన్ని తనిఖీ చేయండి', freshHelp: 'తాజాదనం స్కానర్ స్థితిని చూడండి.',
  assisted: 'సహాయక విధానం', standard: 'సాధారణ హోమ్', language: 'భాష', home: 'హోమ్',
  help: 'సహాయం', helpText: 'మంచి వెలుతురులో స్పష్టంగా తీసిన లేబుల్ ఫోటోను ఉపయోగించండి.',
  voice: 'ఫుడ్‌వైజ్‌తో మాట్లాడండి', voiceLater: 'మాట్లాడే సదుపాయం తరువాత వస్తుంది. ఇప్పుడీ పేజీలోని బటన్లను ఉపయోగించండి.',
  photo: 'లేబుల్ ఫోటోలు', uploadHelp: 'ఒక్కొక్కటి 5 MiB వరకు ఉండే మూడు JPEG, PNG లేదా WebP ఫోటోలను ఎంచుకోండి.',
  upload: 'ఫోటోలను పంపండి', uploading: 'ఫోటోలు పంపుతున్నాము…', tryAgain: 'మళ్లీ తనిఖీ చేయండి',
  checking: 'సేవను తనిఖీ చేస్తున్నాము…', ready: 'నమూనా సేవ సిద్ధంగా ఉంది', offline: 'నమూనా సేవ అందుబాటులో లేదు',
  ocrTitle: 'గుర్తించిన వచనం', ocrReview: 'వచనాన్ని లేబుల్‌తో పోల్చి చూడండి.', ocrEmpty: 'వచనం కనిపించలేదు. స్పష్టమైన ఫోటోతో ప్రయత్నించండి.', mockTitle: 'నమూనా ఫలితం', mockText: 'మీ ఫోటోలు నమూనా సేవకు చేరాయి. కింది వచనం స్థిరమైన ఉదాహరణ. ఇది మీ ఫోటో వివరాలు కాదు.',
  fixture: 'ఉదాహరణ చిరుతిండి · నమూనా లేబుల్ వచనం', freshLater: 'తాజాదనం స్కానింగ్ తరువాత అందుబాటులోకి వస్తుంది. ఈ పేజీ ఆహారాన్ని విశ్లేషించదు.',
  badFiles: 'ఒక్కొక్కటి 5 MiB వరకు ఉండే 1–3 JPEG, PNG లేదా WebP ఫైళ్లను ఎంచుకోండి.',
  invalidImage: 'చిత్రాన్ని చదవలేకపోయాము. స్పష్టమైన JPEG, PNG లేదా WebP ఫోటోను పంపండి.',
  tooLarge: 'ఫైళ్లు చాలా పెద్దవి. చిన్న ఫోటోలను ఎంచుకోండి.',
  unavailable: 'విశ్లేషణ సేవ అందుబాటులో లేదు. కొద్దిసేపటికి మళ్లీ ప్రయత్నించండి.',
  busy: 'సేవ ప్రస్తుతం బిజీగా ఉంది. కొద్దిసేపటికి మళ్లీ ప్రయత్నించండి.',
  timeout: 'సమయం ముగిసింది. ఫోటోలను మళ్లీ పంపండి.',
  sendError: 'ఫోటోలు పంపలేకపోయాము. కనెక్షన్‌ను తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
  skip: 'ప్రధాన విషయానికి వెళ్లండి',
}

const hi = {
  choose: 'अपनी भाषा चुनें', title: 'अपने खाने को जानें।',
  intro: 'खाने के लेबल से शुरू करें या ताज़गी जाँच की स्थिति देखें।',
  assistedTitle: 'हम आपकी कैसे मदद करें?', assistedIntro: 'नीचे दिए विकल्पों में से एक चुनें।',
  label: 'पैकेट वाले खाने को स्कैन करें', labelHelp: 'पैकेट के लेबल की साफ़ फ़ोटो भेजें।',
  fresh: 'ताज़गी जाँचें', freshHelp: 'ताज़गी स्कैनर की स्थिति देखें।',
  assisted: 'सहायता मोड', standard: 'सामान्य होम', language: 'भाषा', home: 'होम',
  help: 'सहायता', helpText: 'अच्छी रोशनी में ली गई साफ़ लेबल फ़ोटो इस्तेमाल करें।',
  voice: 'फ़ूडवाइज़ से बात करें', voiceLater: 'आवाज़ की सुविधा बाद में आएगी। अभी इस पेज के बटन इस्तेमाल करें।',
  photo: 'लेबल की फ़ोटो', uploadHelp: 'अधिकतम तीन JPEG, PNG या WebP फ़ोटो चुनें, हर फ़ोटो 5 MiB तक।',
  upload: 'फ़ोटो भेजें', uploading: 'फ़ोटो भेज रहे हैं…', tryAgain: 'फिर जाँचें',
  checking: 'सेवा की जाँच हो रही है…', ready: 'डेमो सेवा तैयार है', offline: 'डेमो सेवा उपलब्ध नहीं है',
  ocrTitle: 'पहचाना गया पाठ', ocrReview: 'पाठ को लेबल से मिलाएँ।', ocrEmpty: 'पाठ नहीं मिला। अधिक स्पष्ट फ़ोटो आज़माएँ।', mockTitle: 'उदाहरण परिणाम', mockText: 'आपकी फ़ोटो डेमो सेवा तक पहुँच गई। नीचे तय उदाहरण है। यह आपकी फ़ोटो का विवरण नहीं है।',
  fixture: 'उदाहरण स्नैक · नमूना लेबल', freshLater: 'ताज़गी स्कैनिंग बाद में उपलब्ध होगी। यह स्क्रीन खाने का विश्लेषण नहीं करती।',
  badFiles: '1–3 JPEG, PNG या WebP फ़ाइलें चुनें, हर फ़ाइल 5 MiB तक।',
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
    en: { translation: { ...en, text: textAnalysisLocale('en') } },
    te: { translation: { ...te, text: textAnalysisLocale('te') } },
    hi: { translation: { ...hi, text: textAnalysisLocale('hi') } },
  },
  interpolation: { escapeValue: false },
})
