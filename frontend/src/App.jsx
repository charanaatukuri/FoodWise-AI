import { useEffect, useRef, useState } from 'react'
import { Link, Route, Routes, useLocation, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { languages, queryLocale, savedLocale } from './locales.js'
import { errorMessage, validFiles } from './upload.js'
import TextAnalysis from './TextAnalysis.jsx'
import TextAnalysisResult from './TextAnalysisResult.jsx'

function FeatureLinks({ assisted }) {
  const { t } = useTranslation()
  return (
    <div className="feature-grid">
      <Link className="feature primary-feature" to="/scan/ingredients">
        <strong>{t('label')}</strong><span>{t('labelHelp')}</span>
      </Link>
      <Link className="feature" to={assisted ? '/assisted/analyze/text' : '/analyze/text'}>
        <strong>{t('text.title')}</strong><span>{t('text.entryHelp')}</span>
      </Link>
      <Link className="feature" to="/scan/freshness">
        <strong>{t('fresh')}</strong><span>{t('freshHelp')}</span>
      </Link>
    </div>
  )
}

function Home({ assisted, changeLanguage }) {
  const { t } = useTranslation()
  return (
    <>
      <h1 tabIndex={-1}>{t(assisted ? 'assistedTitle' : 'title')}</h1>
      <p className="intro">{t(assisted ? 'assistedIntro' : 'intro')}</p>
      <FeatureLinks assisted={assisted} />
      {assisted && (
        <div className="assisted-actions">
          <details><summary>{t('voice')}</summary><p>{t('voiceLater')}</p></details>
          <button id="assisted-language" className="secondary" onClick={changeLanguage}>{t('language')}</button>
          <details><summary>{t('help')}</summary><p>{t('helpText')}</p></details>
        </div>
      )}
    </>
  )
}

function FoodScan() {
  const { t, i18n } = useTranslation()
  const [files, setFiles] = useState([])
  const [status, setStatus] = useState({ type: 'idle' })
  const { t: analysisText } = useTranslation(undefined, { keyPrefix: 'text' })
  const active = useRef(null)
  const photos = useRef(null)
  const submitButton = useRef(null)
  const resultHeading = useRef(null)
  const invalidFiles = status.message === 'badFiles'
  useEffect(() => () => active.current?.abort(), [])

  useEffect(() => {
    if (status.type === 'result') resultHeading.current.focus()
    if (status.type === 'error') {
      if (status.message === 'badFiles') photos.current.focus()
      else if (document.activeElement === document.body) submitButton.current.focus()
    }
  }, [status])

  async function submit(event) {
    event.preventDefault()
    if (active.current) return
    if (!validFiles(files)) {
      setStatus({ type: 'error', message: 'badFiles' })
      return
    }
    const controller = new AbortController()
    active.current = controller
    setStatus({ type: 'loading' })
    const body = new FormData()
    files.forEach(file => body.append('images', file))
    body.append('metadata', new Blob(['{"ocrLanguage":"auto"}'], { type: 'application/json' }))
    try {
      const response = await fetch('/api/food/scan', {
        method: 'POST', body, signal: controller.signal,
        headers: { 'Accept-Language': i18n.language },
      })
      if (!response.ok) {
        setStatus({ type: 'error', message: errorMessage(response.status) })
        return
      }
      const result = await response.json()
      const pages = result.data?.pages
      if (result.data?.mock !== false || !Array.isArray(pages) || pages.length !== files.length ||
          !pages.every(page => typeof page?.rawText === 'string')) throw new Error('Unexpected result')
      setStatus({ type: 'result', pages })
    } catch {
      if (!controller.signal.aborted) setStatus({ type: 'error', message: 'sendError' })
    } finally {
      active.current = null
    }
  }

  return (
    <>
      <h1 tabIndex={-1}>{t('label')}</h1>
      <p className="intro">{t('labelHelp')}</p>
      <Link className="analysis-route-link" to="/analyze/text">{t('text.title')}</Link>
      <form className="panel" onSubmit={submit} aria-busy={status.type === 'loading'}>
        <label htmlFor="photos">{t('photo')}</label>
        <p id="upload-help">{t('uploadHelp')}</p>
        <input ref={photos} id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple
          aria-invalid={invalidFiles || undefined} aria-describedby={invalidFiles ? 'upload-error' : 'upload-help'}
          onChange={event => {
            setFiles(Array.from(event.target.files))
            setStatus({ type: 'idle' })
          }} disabled={status.type === 'loading'} />
        <button ref={submitButton} className="primary" type="submit" disabled={status.type === 'loading'}>
          {t(status.type === 'loading' ? 'uploading' : 'upload')}
        </button>
      </form>
      <div role="status">
        {status.type === 'loading' && <p>{t('uploading')}</p>}
      </div>
      {status.type === 'result' && (
        <section className="ocr-result panel">
          <h2 ref={resultHeading} tabIndex={-1}>{t('ocrTitle')}</h2><p>{t('ocrReview')}</p>
          {status.pages.map((page, index) => <div key={index}><p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{page.rawText.trim() ? page.rawText : t('ocrEmpty')}</p>
            {page.analysis && <TextAnalysisResult result={page.analysis} t={analysisText} />}
          </div>)}
        </section>
      )}
      {status.type === 'error' && (
        <p id="upload-error" className="error" role={invalidFiles ? undefined : 'alert'}>{t(status.message)}</p>
      )}
    </>
  )
}

function Freshness() {
  const { t } = useTranslation()
  return <><h1 tabIndex={-1}>{t('fresh')}</h1><p className="panel">{t('freshLater')}</p></>
}

function ServiceStatus() {
  const { t, i18n } = useTranslation()
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort('timeout'), 5000)
    fetch('/api/health/ready', {
      signal: controller.signal,
      headers: { 'Accept-Language': i18n.language },
    }).then(async response => {
      if (!response.ok || (await response.json()).data?.capabilities?.ocr !== 'ready') {
        throw new Error('Unavailable')
      }
      if (!controller.signal.aborted) setStatus('ready')
    }).catch(() => {
      if (!controller.signal.aborted || controller.signal.reason === 'timeout') setStatus('offline')
    }).finally(() => clearTimeout(timer))
    return () => { clearTimeout(timer); controller.abort() }
  }, [attempt, i18n.language])

  return (
    <footer className="status">
      <span role="status">{t(status)}</span>
      {status === 'offline' && (
        <button className="text-button" onClick={() => {
          setStatus('checking')
          setAttempt(previous => previous + 1)
        }}>{t('tryAgain')}</button>
      )}
    </footer>
  )
}

export default function App() {
  const { t, i18n } = useTranslation()
  const [choose, setChoose] = useState(() => !queryLocale() && !savedLocale())
  const location = useLocation()
  const navigate = useNavigate()
  const assisted = location.pathname === '/assisted' || location.pathname.startsWith('/assisted/')
  const textAnalysis = ['/analyze/text', '/assisted/analyze/text'].includes(location.pathname)
  const modeDestination = assisted
    ? (textAnalysis ? '/analyze/text' : '/')
    : (textAnalysis ? '/assisted/analyze/text' : '/assisted')
  const modeLabel = assisted ? (textAnalysis ? 'text.standardMode' : 'standard') : 'assisted'
  const main = useRef(null)
  const previousScreen = useRef({ pathname: location.pathname, choose })
  const languageTrigger = useRef(null)

  useEffect(() => { document.documentElement.lang = i18n.language }, [i18n.language])

  useEffect(() => {
    const previous = previousScreen.current
    previousScreen.current = { pathname: location.pathname, choose }
    if (previous.pathname === location.pathname && previous.choose === choose) return

    const trigger = !choose && previous.choose && previous.pathname === location.pathname && languageTrigger.current
    const opener = trigger ? document.getElementById(trigger) : null
    const target = opener ?? main.current.querySelector('h1')
    if (!choose) languageTrigger.current = null
    target?.focus()
  }, [choose, location.pathname])

  function openLanguages(event) {
    languageTrigger.current = event.currentTarget.id
    setChoose(true)
  }

  function select(locale) {
    void i18n.changeLanguage(locale)
    try { localStorage.setItem('foodwise.locale', locale) } catch { /* Storage may be unavailable. */ }
    const search = new URLSearchParams(location.search)
    if (search.has('lang')) {
      search.delete('lang')
      navigate({ pathname: location.pathname, search: search.toString() }, { replace: true })
    }
    setChoose(false)
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-8">
      <a className="skip" href="#main">{t('skip')}</a>
      <header className="header">
        <Link className="brand" to="/" aria-label={t('home')}><span aria-hidden="true">◒</span> FoodWise AI</Link>
        {!choose && <nav aria-label={t('home')}>
          <Link to={modeDestination}>{t(modeLabel)}</Link>
          <button id="header-language" className="text-button" onClick={openLanguages}>{t('language')}</button>
        </nav>}
      </header>
      <main ref={main} id="main" tabIndex={-1}>
        {choose ? (
          <section>
            <h1 tabIndex={-1}>{t('choose')}</h1>
            <div className="language-options">
              {Object.entries(languages).map(([code, name]) => (
                <button key={code} className="secondary" lang={code} onClick={() => select(code)}>{name}</button>
              ))}
            </div>
          </section>
        ) : (
          <Routes>
            <Route path="/assisted" element={<Home assisted changeLanguage={openLanguages} />} />
            <Route path="/analyze/text" element={<TextAnalysis key="manual-standard" />} />
            <Route path="/assisted/analyze/text" element={<TextAnalysis key="manual-assisted" assisted />} />
            <Route path="/scan/ingredients" element={<FoodScan />} />
            <Route path="/scan/freshness" element={<Freshness />} />
            <Route path="*" element={<Home />} />
          </Routes>
        )}
      </main>
      {!choose && <ServiceStatus />}
    </div>
  )
}
