import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from './Icon.jsx'
import { cleanBarcode, lookupProduct, readBarcodePhoto, startCamera } from './barcode.js'
import { addFiles } from './upload.js'
import { useAnnounce, useVoiceActions } from './voice/VoiceProvider.jsx'

// The first option on the scan page. onProduct gets a found product and onMissing opens the photo flow.
export default function BarcodeScan({ onProduct, onMissing, onOpen, initiallyOpen = false }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(initiallyOpen)
  // Camera: off, starting, on or blocked. Work: null, 'photo' or 'lookup'.
  const [camera, setCamera] = useState('off')
  const [work, setWork] = useState(null)
  const [error, setError] = useState(null)
  const [code, setCode] = useState('')
  // Zero keeps the camera off. Each new number starts it again.
  const [run, setRun] = useState(0)
  const video = useRef(null)
  const picker = useRef(null)
  const field = useRef(null)
  // The lookup or photo in progress. Replacing it makes a late answer harmless.
  const active = useRef(null)
  const announce = useAnnounce()

  useEffect(() => () => { active.current?.abort(); active.current = null }, [])

  useEffect(() => {
    if (!run) return
    let stop = null
    let ended = false
    setCamera('starting')
    startCamera(video.current, found => {
      if (ended) return
      stopCamera()
      setCode(found)
      lookup(found)
    }).then(end => {
      if (ended) return end()
      stop = end
      setCamera('on')
      announce({ say: 'ui.barcodeAim' })
    }, () => {
      if (ended) return
      setCamera('blocked')
      announce({ say: 'ui.cameraBlocked' })
    })
    return () => { ended = true; stop?.() }
  }, [run])

  function stopCamera() {
    setRun(0)
    setCamera('off')
  }

  function begin(kind) {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setError(null)
    setWork(kind)
    return controller
  }

  async function lookup(number) {
    const controller = begin('lookup')
    const next = await lookupProduct(number, i18n.language, controller.signal)
    if (active.current !== controller) return
    active.current = null
    setWork(null)
    if (next.type === 'product') onProduct(next.product)
    else if (next.type === 'invalid') setError('badBarcode')
    else { close(); onMissing() }
  }

  function submit(event) {
    event.preventDefault()
    if (work) return
    const number = cleanBarcode(code)
    if (number) {
      stopCamera()
      lookup(number)
    } else {
      setError('badBarcode')
      field.current?.focus()
    }
  }

  async function pick(event) {
    const { files, error: refused } = addFiles([], Array.from(event.target.files).slice(0, 1), 1)
    event.target.value = ''
    if (refused) setError(refused)
    if (!files.length) return
    stopCamera()
    const controller = begin('photo')
    const number = await readBarcodePhoto(files[0]).catch(() => null)
    if (active.current !== controller) return
    if (number) {
      setCode(number)
      lookup(number)
    } else {
      active.current = null
      setWork(null)
      setError('barcodeUnread')
    }
  }

  function close() {
    active.current?.abort()
    active.current = null
    setWork(null)
    setError(null)
    stopCamera()
    setOpen(false)
  }

  function openCamera() {
    if (!open) onOpen?.()
    setOpen(true)
    setError(null)
    setRun(previous => previous + 1)
  }

  useVoiceActions({ scan_barcode: work ? undefined : openCamera })
  useEffect(() => { if (error) announce({ tell: t => t(`ui.${error}`, { max: 1 }) }) }, [error])

  if (!open) return <div className="panel barcode barcode-start">
    <Icon name="barcode" />
    <p>{t('ui.barcodeHelp')}</p>
    <div className="actions">
      <button type="button" className="primary" onClick={openCamera}>
        <Icon name="barcode" />{t('ui.scanBarcode')}</button>
    </div>
  </div>

  const showing = camera === 'starting' || camera === 'on'
  const cameraText = { starting: 'ui.barcodeStarting', on: 'ui.barcodeAim', blocked: 'ui.cameraBlocked' }[camera]
  const status = { lookup: 'ui.barcodeLookup', photo: 'ui.barcodeReading' }[work] ?? cameraText
  return <section className="panel barcode" aria-labelledby="barcode-heading">
    <h2 id="barcode-heading"><Icon name="barcode" />{t('ui.scanBarcode')}</h2>
    <video ref={video} muted playsInline hidden={!showing} aria-label={t('ui.barcodeCamera')} />
    <p role="status" className={work || camera === 'starting' ? 'loading' : undefined}>{status && t(status)}</p>
    <p id="barcode-error" role="alert" className={error ? 'error' : undefined}>{error && t(`ui.${error}`, { max: 1 })}</p>
    <div className="actions">
      {!showing && <button type="button" className="secondary" disabled={Boolean(work)}
        onClick={() => { setError(null); setRun(previous => previous + 1) }}>
        <Icon name="camera" />{t('ui.useCamera')}</button>}
      <button type="button" className="secondary" disabled={Boolean(work)} onClick={() => picker.current.click()}>
        <Icon name="upload" />{t('ui.barcodePhoto')}</button>
      <input ref={picker} type="file" hidden accept="image/jpeg,image/png,image/webp"
        aria-label={t('ui.barcodePhoto')} onChange={pick} />
      <button type="button" className="secondary" onClick={close}><Icon name="close" />{t('ui.close')}</button>
    </div>
    <form onSubmit={submit} autoComplete="off">
      <label htmlFor="barcode-number">{t('ui.barcodeNumber')}</label>
      <input id="barcode-number" ref={field} inputMode="numeric" maxLength={24} value={code} readOnly={Boolean(work)}
        aria-invalid={error === 'badBarcode' || undefined} aria-describedby={error ? 'barcode-error' : undefined}
        onChange={event => { setCode(event.target.value); setError(null) }} />
      <div className="actions"><button type="submit" className="primary" aria-disabled={Boolean(work)}>
        {t('ui.findProduct')}<Icon name="next" /></button></div>
    </form>
  </section>
}
