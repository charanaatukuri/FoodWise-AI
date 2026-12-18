import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from './Icon.jsx'
import { addFiles, rotatePhoto } from './upload.js'
import { useAnnounce, useVoiceActions } from './voice/VoiceProvider.jsx'

export function Steps({ labels, current }) {
  const { t } = useTranslation()
  return <div className="steps">
    <p>{t('ui.stepOf', { current: current + 1, total: labels.length })}</p>
    <ol>{labels.map((label, index) => <li key={label} aria-current={index === current ? 'step' : undefined}
      className={index < current ? 'done' : undefined}>
      <span aria-hidden="true">{index < current ? <Icon name="check" /> : index + 1}</span>{label}
    </li>)}</ol>
  </div>
}

// Also used for empty states. The icon and title carry the meaning without relying on colour.
export function Notice({ tone = 'info', title, children, headingRef, role, id }) {
  return <section className={`notice notice-${tone}`} role={role} id={id}>
    <Icon name={tone === 'info' ? 'info' : 'alert'} />
    <div>
      {title && <h2 ref={headingRef} tabIndex={-1}>{title}</h2>}
      {children}
    </div>
  </section>
}

export function usePreviews(files) {
  const [previews, setPreviews] = useState([])
  useEffect(() => {
    const urls = files.map(file => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [files])
  return previews
}

// scanning shows that the photos are being read. The status text beside it says the same.
export function Gallery({ files, onRemove, onRotate, rotating = false, scanning = false }) {
  const { t } = useTranslation()
  const previews = usePreviews(files)
  if (!files.length) return null
  return <ul className="gallery">{files.map((file, index) => {
    const name = t('ui.photoNumber', { number: index + 1 })
    // The position is the key, so a rotated photo keeps its buttons and their focus.
    return <li key={index}>
      {previews[index] && <div className="photo">
        <img src={previews[index]} alt={name} />
        {scanning && <span className="scan" aria-hidden="true" />}
      </div>}
      <span>{name}</span>
      {onRotate && <div className="turns">
        {[['Left', -90], ['Right', 90]].map(([side, degrees]) => <button key={side} type="button" className="secondary"
          aria-disabled={rotating} aria-label={t(`ui.rotate${side}Number`, { number: index + 1 })}
          onClick={() => onRotate(index, degrees)}>
          <Icon name={`turn${side}`} />{t(`ui.rotate${side}`)}
        </button>)}
      </div>}
      {onRemove && <button type="button" className="secondary" onClick={() => onRemove(index)}
        aria-label={t('ui.removeNumber', { number: index + 1 })}>
        <Icon name="close" />{t('ui.remove')}
      </button>}
    </li>
  })}</ul>
}

export function ImageUploader({ files, onFiles, max, title, help, disabled = false, scanning = false, rotatable = false }) {
  const { t } = useTranslation()
  const id = useId()
  const browse = useRef(null)
  const camera = useRef(null)
  const cameraButton = useRef(null)
  const announce = useAnnounce()
  const latest = useRef(files)
  useEffect(() => { latest.current = files }, [files])
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState(null)
  const [rotating, setRotating] = useState(false)
  const full = files.length >= max

  function add(list) {
    const result = addFiles(files, Array.from(list), max)
    setError(result.error)
    onFiles(result.files)
    // After onFiles, so a problem is heard instead of "photo added".
    if (result.error) announce({ tell: t => t(`ui.${result.error}`, { max }) })
  }

  function pick(event) {
    add(event.target.files)
    // Clearing the input lets the same photo be chosen again after it is removed.
    event.target.value = ''
  }

  function remove(index) {
    setError(null)
    onFiles(files.filter((_, position) => position !== index))
    browse.current?.focus()
  }

  async function rotate(index, degrees) {
    if (rotating) return
    setRotating(true)
    setError(null)
    try {
      const turned = await rotatePhoto(files[index], degrees)
      // The list may have changed while the photo was being turned.
      onFiles(latest.current.map(file => file === files[index] ? turned : file))
    } catch {
      setError('rotateFailed')
      announce({ say: 'ui.rotateFailed' })
    } finally {
      setRotating(false)
    }
  }

  // Voice cannot press the photo button, so it moves there and says the words on it.
  function pointToButton() {
    // Waits for the screen, because a full list keeps the buttons disabled until a photo is gone.
    const button = () => cameraButton.current?.offsetParent ? cameraButton.current : browse.current
    requestAnimationFrame(() => { button()?.focus(); button()?.scrollIntoView({ block: 'start' }) })
    return button() === cameraButton.current ? 'ui.camera' : files.length ? 'ui.addPhotos' : 'ui.browse'
  }

  useVoiceActions(disabled ? {} : {
    take_photo: () => full ? null : pointToButton(),
    retake: files.length ? () => {
      const button = pointToButton()
      remove(files.length - 1)
      return { say: 'photoRemoved', button: files.length === 1 && button === 'ui.addPhotos' ? 'ui.browse' : button }
    } : undefined,
    rotate: rotatable && files.length ? degrees => { rotate(files.length - 1, degrees) } : undefined,
  })

  return <div className="uploader">
    <div className={dragging ? 'dropzone dragging' : 'dropzone'}
      onDragOver={event => { event.preventDefault(); if (!disabled) setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); if (!disabled) add(event.dataTransfer.files) }}>
      <Icon name="upload" />
      <div>
        <p className="dropzone-title">{title}</p>
        <p id={`${id}-help`}>{help}</p>
      </div>
      <div className="actions">
        <button ref={browse} type="button" className="secondary" disabled={disabled || full}
          aria-describedby={error ? `${id}-help ${id}-error` : `${id}-help`}
          onClick={event => event.currentTarget.parentElement.querySelector('[data-browse]').click()}>
          <Icon name={files.length ? 'plus' : 'label'} />{t(files.length ? 'ui.addPhotos' : 'ui.browse')}
        </button>
        <button ref={cameraButton} type="button" className="secondary touch-only" disabled={disabled || full}
          onClick={() => camera.current.click()}>
          <Icon name="camera" />{t('ui.camera')}
        </button>
        <input data-browse type="file" hidden multiple accept="image/jpeg,image/png,image/webp"
          aria-label={title} onChange={pick} />
        <input ref={camera} type="file" hidden accept="image/jpeg,image/png,image/webp" capture="environment"
          aria-label={t('ui.camera')} onChange={pick} />
      </div>
    </div>
    <p id={`${id}-error`} role="alert" className={error ? 'error' : undefined}>
      {error && t(`ui.${error}`, { max })}
    </p>
    <Gallery files={files} onRemove={disabled ? undefined : remove}
      onRotate={rotatable && !disabled ? rotate : undefined} rotating={rotating} scanning={scanning} />
    <p role="status" className="count">{files.length > 0 && t('ui.photosChosen', { count: files.length, max })}</p>
  </div>
}
