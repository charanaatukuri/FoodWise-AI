import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from './Icon.jsx'
import { cleanBarcode, guide, lookupProduct, readBarcodePhoto, startCamera } from './barcode.js'
import { addFiles } from './upload.js'
import { useAnnounce, useVoiceActions } from './voice/VoiceProvider.jsx'

// How long the camera tries alone before the other ways are offered.
const slowAfter = 10000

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
  // What the open camera can do: { cameras, current, torch }.
  const [device, setDevice] = useState(null)
  // The camera the user switched to. Without one, the best camera is chosen.
  const [wanted, setWanted] = useState(null)
  const [light, setLight] = useState(false)
  const [slow, setSlow] = useState(false)
  const video = useRef(null)
  const picker = useRef(null)
  const phoneCamera = useRef(null)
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
    startCamera(video.current, {
      deviceId: wanted,
      found(number) {
        if (ended) return
        stopCamera()
        setCode(number)
        lookup(number)
      },
      other() { if (!ended) setError('otherCode') },
    }).then(opened => {
      if (ended) return opened.stop()
      stop = opened.stop
      setDevice(opened)
      setCamera('on')
      announce({ say: 'ui.barcodeAim' })
    }, () => {
      if (ended) return
      setCamera('blocked')
      announce({ say: 'ui.cameraBlocked' })
    })
    return () => { ended = true; stop?.(); setDevice(null); setLight(false); setSlow(false) }
  }, [run])

  useEffect(() => {
    if (camera !== 'on') return
    const timer = setTimeout(() => {
      setSlow(true)
      announce({ say: 'ui.barcodeSlow' })
    }, slowAfter)
    return () => clearTimeout(timer)
  }, [camera, run])

  function stopCamera() {
    setRun(0)
    setCamera('off')
  }

  function startAgain(deviceId = wanted) {
    setWanted(deviceId)
    setError(null)
    setRun(previous => previous + 1)
  }

  function switchCamera() {
    const { cameras, current } = device
    startAgain(cameras[(cameras.indexOf(current) + 1) % cameras.length])
  }

  function toggleLight() {
    device.torch(!light).then(() => setLight(!light), () => {})
  }

  // The phone's own camera app cannot open while this page still uses the camera.
  function takePhoto() {
    stopCamera()
    phoneCamera.current.click()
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
    const answer = await readBarcodePhoto(files[0]).catch(() => null)
    if (active.current !== controller) return
    if (answer?.type === 'product') {
      setCode(answer.code)
      lookup(answer.code)
    } else {
      active.current = null
      setWork(null)
      setError(answer ? 'otherCode' : 'barcodeUnread')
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
    startAgain()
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
  const numberWrong = error === 'badBarcode'
  const status = { lookup: 'ui.barcodeLookup', photo: 'ui.barcodeReading' }[work] ?? cameraText
  return <section className="panel barcode" aria-labelledby="barcode-heading">
    <h2 id="barcode-heading"><Icon name="barcode" />{t('ui.scanBarcode')}</h2>
    <div className="viewfinder" hidden={!showing}>
      <video ref={video} muted playsInline aria-label={t('ui.barcodeCamera')} />
      <span className="guide" aria-hidden="true" style={{ width: `${guide.width * 100}%`, height: `${guide.height * 100}%` }} />
    </div>
    <p role="status" className={work || camera === 'starting' ? 'loading' : undefined}>{status && t(slow ? 'ui.barcodeSlow' : status)}</p>
    <p id="barcode-error" role="alert" className={error ? 'error' : undefined}>{error && t(`ui.${error}`, { max: 1 })}</p>
    {slow && <div className="actions">
      <button type="button" className="primary" onClick={takePhoto}><Icon name="camera" />{t('ui.camera')}</button>
      <button type="button" className="primary" onClick={() => field.current.focus()}><Icon name="pencil" />{t('ui.typeNumber')}</button>
    </div>}
    <div className="actions">
      {camera === 'on' && device?.torch && <button type="button" className="secondary" onClick={toggleLight}>
        <Icon name="light" />{t(light ? 'ui.lightOff' : 'ui.lightOn')}</button>}
      {camera === 'on' && device?.cameras.length > 1 && <button type="button" className="secondary" onClick={switchCamera}>
        <Icon name="switchCamera" />{t('ui.switchCamera')}</button>}
      {!showing && <button type="button" className="secondary" disabled={Boolean(work)} onClick={() => startAgain()}>
        <Icon name="camera" />{t('ui.useCamera')}</button>}
      <button type="button" className="secondary" disabled={Boolean(work)} onClick={() => picker.current.click()}>
        <Icon name="upload" />{t('ui.barcodePhoto')}</button>
      <input ref={picker} type="file" hidden accept="image/jpeg,image/png,image/webp"
        aria-label={t('ui.barcodePhoto')} onChange={pick} />
      <input ref={phoneCamera} type="file" hidden accept="image/jpeg,image/png,image/webp" capture="environment"
        aria-label={t('ui.camera')} onChange={pick} />
      <button type="button" className="secondary" onClick={close}><Icon name="close" />{t('ui.close')}</button>
    </div>
    <form onSubmit={submit} autoComplete="off">
      <label htmlFor="barcode-number">{t('ui.barcodeNumber')}</label>
      <input id="barcode-number" ref={field} inputMode="numeric" maxLength={24} value={code} readOnly={Boolean(work)}
        aria-invalid={numberWrong || undefined} aria-describedby={numberWrong ? 'barcode-error' : undefined}
        onChange={event => { setCode(event.target.value); setError(null) }} />
      <div className="actions"><button type="submit" className="primary" aria-disabled={Boolean(work)}>
        {t('ui.findProduct')}<Icon name="next" /></button></div>
    </form>
  </section>
}
