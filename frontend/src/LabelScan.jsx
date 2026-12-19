import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { KeptPacket } from './ComparePackets.jsx'
import BarcodeScan from './BarcodeScan.jsx'
import Icon from './Icon.jsx'
import { hasLabelContent } from './labelContent.js'
import TextAnalysis from './TextAnalysis.jsx'
import { ImageUploader, Notice, Steps } from './parts.jsx'
import { errorMessage, maxLabelPhotos, preparePhoto, scanOutcome, validFiles } from './upload.js'
import { tellAll } from './voice/actions.js'
import { useAnnounce, useVoiceActions } from './voice/VoiceProvider.jsx'
import { apiUrl } from './pages.js'

// What voice says after a photo was read. These are the messages that the screen shows.
function guidance(next) {
  if (next.type === 'notConnected') return tellAll('ui.ocrTitle', 'ui.ocrText')
  if (next.type === 'unreadable') return tellAll('ui.unreadableTitle', 'ui.unreadableRotate', 'ui.unreadableText')
  if (next.type === 'error') return tellAll(next.message)
  if (!hasLabelContent(next.text)) return { say: 'ui.nothingFound' }
  return next.needsRetake ? tellAll('voice.labelRead', 'ui.unreadableText') : { say: 'labelRead' }
}

export default function LabelScan() {
  const { t, i18n } = useTranslation()
  const [files, setFiles] = useState([])
  const [state, setState] = useState({ type: 'idle' })
  // Null means the photo step. A string is the label text to check, and may be empty.
  const [review, setReview] = useState(null)
  // Typed or corrected text survives a return to the photo step.
  const [draft, setDraft] = useState('')
  const [product, setProduct] = useState(null)
  const active = useRef(null)
  const notice = useRef(null)
  const heading = useRef(null)
  const returned = useRef(false)
  const loading = state.type === 'loading'
  const announce = useAnnounce()

  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => {
    if (['noProduct', 'notConnected', 'unreadable', 'error'].includes(state.type)) notice.current?.focus()
  }, [state])
  useEffect(() => {
    const away = review !== null || product !== null
    if (!away && returned.current) heading.current?.focus()
    returned.current = away
  }, [review, product])

  async function submit(event) {
    event?.preventDefault()
    if (active.current) return
    if (!validFiles(files)) {
      setState({ type: 'error', message: 'ui.choosePhoto' })
      return
    }
    const controller = new AbortController()
    active.current = controller
    setState({ type: 'loading' })
    const body = new FormData()
    let next
    try {
      const photos = await Promise.all(files.map(preparePhoto))
      photos.forEach((photo, index) => body.append('images', photo, `label-${index + 1}.jpg`))
      body.append('metadata', new Blob(['{"ocrLanguage":"auto"}'], { type: 'application/json' }))
    } catch {
      next = { type: 'error', message: 'invalidImage' }
    }
    if (active.current !== controller) return
    if (!next) try {
      const response = await fetch(apiUrl('/api/food/scan'), {
        method: 'POST', body, signal: controller.signal,
        headers: { 'Accept-Language': i18n.language },
      })
      next = response.ok ? scanOutcome((await response.json()).data)
        : { type: 'error', message: errorMessage(response.status) }
    } catch {
      next = { type: 'error', message: 'sendError' }
    }
    if (active.current !== controller) return
    active.current = null
    if (next.type === 'text') {
      setState({ type: 'idle' })
      setReview({ text: next.text, read: true, needsRetake: next.needsRetake })
    } else setState(next)
    announce(guidance(next))
  }

  function cancel() {
    active.current?.abort()
    active.current = null
    setState({ type: 'idle' })
  }

  useVoiceActions({
    go_back: loading ? cancel : undefined,
    continue: loading || review || product ? undefined : () => {
      if (!files.length) return 'noPhoto'
      submit()
      return 'ui.reading'
    },
    // Typing from here keeps the photos, as the button does.
    type_label: loading || review || product ? undefined : () => setReview({ text: draft, read: false }),
  })

  if (product) return <TextAnalysis initialText={product.labelText} product={product} onBack={() => setProduct(null)} />

  if (review) {
    return <TextAnalysis initialText={review.text} photos={files} read={review.read} needsRetake={review.needsRetake}
      onBack={text => { setDraft(text); setReview(null) }} />
  }

  const typeText = <button type="button" className="primary" onClick={() => setReview({ text: draft, read: false })}>
    <Icon name="pencil" />{t('ui.typeLabel')}
  </button>

  return <>
    <Steps current={0} labels={[t('ui.stepPhoto'), t('ui.stepCheck'), t('ui.stepResult')]} />
    <h1 ref={heading} tabIndex={-1}>{t('ui.foodTitle')}</h1>
    <KeptPacket />
    <BarcodeScan onProduct={found => { cancel(); setProduct(found) }} onMissing={() => { cancel(); setState({ type: 'noProduct' }); announce({ say: 'ui.productNotFound' }) }}
      onOpen={() => { if (!loading) setState({ type: 'idle' }) }} />
    {state.type === 'noProduct' && <Notice tone="warn" title={t('ui.productNotFound')} headingRef={notice} />}
    <h2 className="or-photo">{t('ui.orPhoto')}</h2>
    <p className="intro">{t('ui.photoHelp')}</p>
    <form onSubmit={submit} aria-busy={loading}>
      <ImageUploader files={files} max={maxLabelPhotos} title={t('ui.dropLabel')} help={t('ui.fileTypes')}
        disabled={loading} scanning={loading} rotatable onFiles={next => {
          if (next.length > files.length) announce({ say: 'photoAdded' })
          setFiles(next)
          setState({ type: 'idle' })
        }} />
      <div className="actions">
        <button className="primary" type="submit" disabled={loading}>
          {t(loading ? 'ui.reading' : 'ui.readLabel')}{!loading && <Icon name="next" />}
        </button>
        {loading && <button className="secondary" type="button" onClick={cancel}>{t('ui.cancel')}</button>}
        {!loading && <button className="secondary" type="button"
          onClick={() => setReview({ text: draft, read: false })}>{t('ui.typeLabel')}</button>}
      </div>
    </form>
    <p role="status" className={loading ? 'loading' : undefined}>{loading && t('ui.readingHelp')}</p>
    {state.type === 'notConnected' && <Notice title={t('ui.ocrTitle')} headingRef={notice}>
      <p>{t('ui.ocrText')}</p>{typeText}
    </Notice>}
    {state.type === 'unreadable' && <Notice tone="warn" title={t('ui.unreadableTitle')} headingRef={notice}>
      <p>{t('ui.unreadableRotate')}</p><p>{t('ui.unreadableText')}</p>{typeText}
    </Notice>}
    {state.type === 'error' && <Notice tone="warn" title={t('ui.problem')} headingRef={notice}>
      <p>{t(state.message)}</p>{state.message !== 'ui.choosePhoto' && typeText}
    </Notice>}
  </>
}
