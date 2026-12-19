import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { CompareContext } from './ComparePackets.jsx'
import Home from './Home.jsx'
import Icon from './Icon.jsx'
import LabelScan from './LabelScan.jsx'
import MyAllergies from './MyAllergies.jsx'
import TextAnalysis from './TextAnalysis.jsx'
import VoiceSettings from './VoiceSettings.jsx'
import { languages, queryLocale, savedLocale } from './locales.js'
import { apiUrl } from './pages.js'
import { AssistedContext, basePath, isAssisted, modePath } from './mode.js'
import VoiceButton from './voice/VoiceButton.jsx'
import VoiceProvider from './voice/VoiceProvider.jsx'

function ServiceStatus() {
  const { t, i18n } = useTranslation()
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort('timeout'), 5000)
    fetch(apiUrl('/api/health/ready'), {
      signal: controller.signal,
      headers: { 'Accept-Language': i18n.language },
    }).then(response => {
      if (!response.ok) throw new Error('Unavailable')
      if (!controller.signal.aborted) setStatus('ui.serviceReady')
    }).catch(() => {
      if (!controller.signal.aborted || controller.signal.reason === 'timeout') setStatus('ui.serviceOffline')
    }).finally(() => clearTimeout(timer))
    return () => { clearTimeout(timer); controller.abort() }
  }, [attempt, i18n.language])

  return <p className="service">
    <span role="status">{t(status)}</span>
    {status === 'ui.serviceOffline' && <button className="text-button" onClick={() => {
      setStatus('checking')
      setAttempt(previous => previous + 1)
    }}>{t('tryAgain')}</button>}
  </p>
}

function LanguageButtons({ select }) {
  const { t, i18n } = useTranslation()
  return <div className="languages" role="group" aria-label={t('choose')}>
    {Object.entries(languages).map(([code, name]) => <button key={code} type="button" lang={code}
      aria-pressed={i18n.language === code} onClick={() => select(code)}>{name}</button>)}
  </div>
}

function Header({ assisted, toggleMode, select }) {
  const { t } = useTranslation()
  return <header className="header">
    <div className="wrap">
      <Link className="brand" to={modePath('/', assisted)}><Icon name="leaf" />FoodWise AI</Link>
      <nav aria-label={t('ui.mainNav')}>
        <NavLink end to={modePath('/', assisted)}>{t('home')}</NavLink>
        <NavLink to={modePath('/scan/ingredients', assisted)}>{t('ui.navScan')}</NavLink>
        {/* "My allergies" is linked from the home page and the result instead: in Telugu assisted mode
            at 390 px it would add a third row to the header. */}
      </nav>
      <div className="preferences">
        <LanguageButtons select={select} />
        <button type="button" role="switch" aria-checked={assisted} className="switch" onClick={toggleMode}>
          <span className="switch-track" aria-hidden="true" />{t('assisted')}
        </button>
      </div>
    </div>
  </header>
}

export default function App() {
  const { t, i18n } = useTranslation()
  const [choose, setChoose] = useState(() => !queryLocale() && !savedLocale())
  const location = useLocation()
  const navigate = useNavigate()
  const assisted = isAssisted(location.pathname)
  const path = basePath(location.pathname)
  // The first packet of a comparison stays in memory while the second is added.
  const [kept, setKept] = useState(null)
  const [scanRun, setScanRun] = useState(0)
  const main = useRef(null)
  const previousScreen = useRef({ path, choose, scanRun })

  useEffect(() => { document.documentElement.lang = i18n.language }, [i18n.language])
  // Before the first paint, so assisted mode never shows a moment of motion.
  useLayoutEffect(() => { document.documentElement.classList.toggle('assisted', assisted) }, [assisted])
  useEffect(() => {
    const previous = previousScreen.current
    previousScreen.current = { path, choose, scanRun }
    // Changing mode keeps the same screen, so focus stays on the switch.
    if (previous.path === path && previous.choose === choose && previous.scanRun === scanRun) return
    window.scrollTo(0, 0)
    main.current.querySelector('h1')?.focus()
  }, [choose, path, scanRun])

  function select(locale) {
    const changed = i18n.changeLanguage(locale)
    try { localStorage.setItem('foodwise.locale', locale) } catch { /* Storage may be unavailable. */ }
    const search = new URLSearchParams(location.search)
    if (search.has('lang')) {
      search.delete('lang')
      navigate({ pathname: location.pathname, search: search.toString() }, { replace: true })
    }
    setChoose(false)
    return changed
  }

  // A new key gives the scan screen no photos or text from the previous packet.
  function startScan(result) {
    setKept(result)
    setScanRun(previous => previous + 1)
    navigate(modePath('/scan/ingredients', assisted))
  }

  const toggleMode = () => navigate({ pathname: modePath(path, !assisted), search: location.search }, { replace: true })

  if (choose) {
    return <main ref={main} id="main" className="wrap choose">
      <p className="brand"><Icon name="leaf" />FoodWise AI</p>
      <h1 tabIndex={-1}>
        <span lang="en">Choose your language</span>
        <span lang="te">మీ భాషను ఎంచుకోండి</span>
        <span lang="hi">अपनी भाषा चुनें</span>
      </h1>
      <div className="choices">{Object.entries(languages).map(([code, name]) =>
        <button key={code} type="button" className="secondary" lang={code} onClick={() => select(code)}>{name}<Icon name="next" /></button>)}
      </div>
    </main>
  }

  return <AssistedContext value={assisted}><VoiceProvider select={select}>
    <a className="skip" href="#main">{t('skip')}</a>
    <Header assisted={assisted} toggleMode={toggleMode} select={select} />
    {/* Before the page content, so one Shift+Tab from a new heading reaches it. */}
    <VoiceButton />
    <main ref={main} id="main" tabIndex={-1} className="wrap">
      <CompareContext value={{ kept, setKept, startScan }}>
        <div key={path} className="page"><Routes location={{ ...location, pathname: path }}>
          <Route path="/analyze/text" element={<TextAnalysis />} />
          <Route path="/scan/ingredients" element={<LabelScan key={scanRun} />} />
          <Route path="/my-allergies" element={<MyAllergies />} />
          <Route path="/voice-settings" element={<VoiceSettings />} />
          <Route path="/" element={<Home />} />
          {/* Old and mistyped links open Home in the same mode. */}
          <Route path="*" element={<Navigate replace to={{ pathname: modePath('/', assisted), search: location.search }} />} />
        </Routes></div>
      </CompareContext>
    </main>
    <footer className="footer"><div className="wrap">
      <div>
        <p>{t('ui.footer')}</p>
        <p className="credit">{t('text.offCredit')}{' '}
          <a href="https://world.openfoodfacts.org" rel="noreferrer">Open Food Facts</a>{' · '}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noreferrer">ODbL</a></p>
      </div>
      {/* On every screen, so voice can be turned on again from anywhere. */}
      <Link className="text-button" to={modePath('/voice-settings', assisted)}>{t('voice.settings')}</Link>
      <ServiceStatus />
    </div></footer>
  </VoiceProvider></AssistedContext>
}
