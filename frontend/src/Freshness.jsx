import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from './Icon.jsx'
import { Gallery, ImageUploader, Notice, Steps } from './parts.jsx'
import { maxFreshnessPhotos, minFreshnessPhotos } from './upload.js'
import { useAnnounce, useVoiceActions } from './voice/VoiceProvider.jsx'

// Invented example data. It never comes from a model and never describes the chosen photos.
const samplePhotos = ['sampleGood', 'sampleSpot', 'sampleUnclear']

function Sample() {
  const { t } = useTranslation()
  return <section className="sample" aria-labelledby="sample-heading">
    <p className="sample-flag">{t('ui.sampleFlag')}</p>
    <h2 id="sample-heading">{t('ui.sampleTitle')}</h2>
    <p>{t('ui.sampleNote')}</p>
    <div className="sample-overall"><Icon name="alert" /><div>
      <p>{t('ui.sampleOverall')}</p><p><strong>{t('ui.sampleSpoiled')}</strong></p>
    </div></div>
    <ul className="rows">{samplePhotos.map((key, index) => <li key={key}>
      <strong>{t('ui.samplePhoto', { number: index + 1 })}</strong> {t(`ui.${key}`)}
    </li>)}</ul>
    <p>{t('ui.sampleRule')}</p>
  </section>
}

export default function Freshness() {
  const { t } = useTranslation()
  const [files, setFiles] = useState([])
  const [stage, setStage] = useState('photos')
  const [sample, setSample] = useState(false)
  const [missing, setMissing] = useState(false)
  const heading = useRef(null)
  const moved = useRef(false)
  const announce = useAnnounce()
  useEffect(() => { if (moved.current) heading.current?.focus() }, [stage])

  function go(next) {
    moved.current = true
    setStage(next)
  }

  useVoiceActions(stage === 'result' ? { go_back: () => go('photos') } : {
    continue: () => {
      submit()
      return files.length < minFreshnessPhotos ? 'ui.needTwo' : 'freshnessLimit'
    },
  })

  function submit(event) {
    event?.preventDefault()
    if (files.length < minFreshnessPhotos) setMissing(true)
    else go('result')
  }

  const steps = [t('ui.stepPhotos'), t('ui.stepResult')]
  if (stage === 'result') {
    return <>
      <Steps current={1} labels={steps} />
      <h1 ref={heading} tabIndex={-1}>{t('ui.freshTitle')}</h1>
      <Gallery files={files} />
      <Notice title={t('ui.freshUnavailable')}>
        <p>{t('ui.freshUnavailableText')}</p>
      </Notice>
      <div className="actions">
        <button type="button" className="secondary" onClick={() => go('photos')}>
          <Icon name="back" />{t('ui.changePhotos')}</button>
        <button type="button" className="secondary" aria-expanded={sample} onClick={() => setSample(!sample)}>
          {t(sample ? 'ui.hideSample' : 'ui.showSample')}</button>
      </div>
      {sample && <Sample />}
      <section className="panel">
        <h2>{t('ui.lookTitle')}</h2>
        <ul className="safety">{[1, 2, 3].map(tip => <li key={tip}><Icon name="check" />{t(`ui.look${tip}`)}</li>)}</ul>
        <p><strong>{t('ui.photoLimit')}</strong></p>
      </section>
    </>
  }

  return <>
    <Steps current={0} labels={steps} />
    <h1 ref={heading} tabIndex={-1}>{t('ui.freshTitle')}</h1>
    <p className="intro">{t('ui.freshHelp')}</p>
    <form onSubmit={submit}>
      <ImageUploader files={files} max={maxFreshnessPhotos} title={t('ui.dropFruit')} help={t('ui.fileTypes')}
        onFiles={next => {
          if (next.length > files.length) announce({ say: next.length < minFreshnessPhotos ? 'ui.needTwo' : 'photoAdded' })
          setFiles(next)
          setMissing(false)
        }} />
      <p role="alert" className={missing ? 'error' : undefined}>{missing && t('ui.needTwo')}</p>
      <div className="actions">
        <button className="primary" type="submit">{t('ui.continue')}<Icon name="next" /></button>
      </div>
    </form>
  </>
}
