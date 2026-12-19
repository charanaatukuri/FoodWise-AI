import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from './Icon.jsx'
import { rates } from './voice/settings.js'
import { useVoice } from './voice/VoiceProvider.jsx'

function Switch({ name, on, disabled, onChange, t }) {
  return <div className="setting">
    <button type="button" role="switch" className="switch" aria-checked={on} aria-describedby={`${name}-help`} disabled={disabled} onClick={() => onChange(!on)}>
      <span className="switch-track" aria-hidden="true" />{t(name)}
      {/* The switch already tells a screen reader its state. */}
      <span className="setting-state" aria-hidden="true">{t(on ? 'on' : 'off')}</span>
    </button>
    <p id={`${name}-help`}>{t(`${name}Help`)}</p>
  </div>
}

export default function VoiceSettings() {
  const { t } = useTranslation(undefined, { keyPrefix: 'voice' })
  const { preferences, configure, example } = useVoice()
  const [saved, setSaved] = useState(null)
  const set = next => setSaved(configure(next))
  const off = !preferences.enabled

  return <>
    <h1 tabIndex={-1}>{t('settings')}</h1>
    <p className="intro">{t('settingsIntro')}</p>
    <Switch name="settingVoice" on={preferences.enabled} onChange={enabled => set({ enabled })} t={t} />
    {/* Reading aloud without being asked is itself a request for speech. */}
    <Switch name="settingAuto" on={preferences.autoRead} disabled={off}
      onChange={autoRead => set(autoRead ? { autoRead, speak: true } : { autoRead })} t={t} />
    <Switch name="settingAnswer" on={preferences.autoAnswer} disabled={off} onChange={autoAnswer => set({ autoAnswer })} t={t} />
    <fieldset className="setting speeds" disabled={off}>
      <legend>{t('settingSpeed')}</legend>
      <div>{rates.map((rate, index) => <label key={rate}>
        <input type="radio" name="voice-speed" checked={preferences.rate === rate} onChange={() => set({ rate })} />{t(`speed${index + 1}`)}
      </label>)}</div>
      <button type="button" className="secondary" onClick={example}><Icon name="speaker" />{t('hearExample')}</button>
    </fieldset>
    <p role="status" className={saved === false ? 'error' : 'allergy-saved'}>
      {saved === true && <><Icon name="check" />{t('settingsSaved')}</>}
      {saved === false && t('settingsNotSaved')}
    </p>
  </>
}
