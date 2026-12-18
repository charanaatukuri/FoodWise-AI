import { useEffect, useRef } from 'react'
import Icon from '../Icon.jsx'
import { useVoice } from './VoiceProvider.jsx'

const icons = { ready: 'mic', listening: 'mic', thinking: 'info', speaking: 'speaker', missed: 'alert' }

// Always on screen. The words on the button give its state, so nothing depends on colour.
export default function VoiceButton() {
  const { supported, status, heard, text, choices, silent, explaining, t, press, start, choose, close } = useVoice()
  const button = useRef(null)
  const explanation = useRef(null)
  useEffect(() => { if (explaining) explanation.current?.focus() }, [explaining])

  if (!supported) return <p className="voice-note wrap"><Icon name="info" />{t('unsupported')}</p>

  const open = explaining || heard || text
  // The closed panel takes its buttons with it, so focus goes back to the voice button.
  const leave = action => () => { button.current.focus(); action() }

  return <section className="voice" aria-label={t('title')}
    onKeyDown={event => { if (event.key === 'Escape' && open) leave(close)() }}>
    <div className={open ? 'voice-panel' : undefined}>
      {explaining && <>
        <h2 ref={explanation} tabIndex={-1}>{t('explainTitle')}</h2>
        <p>{t('explain')}</p>
        <p>{t('explainPrivacy')}</p>
        <div className="actions">
          <button type="button" className="primary" onClick={leave(start)}><Icon name="mic" />{t('start')}</button>
          <button type="button" className="secondary" onClick={leave(close)}>{t('notNow')}</button>
        </div>
      </>}
      <div aria-live="polite">
        {heard && <p>{t('youSaid', { text: heard })}</p>}
        {text && <p className="voice-reply">{text}</p>}
        {silent && <p>{t('noVoice')}</p>}
      </div>
      {!explaining && open && <div className="actions">
        {choices.map(({ match, label, number }) => <button key={label} type="button" className="primary"
          onClick={leave(() => choose(match))}>{number && `${number}. `}{t(label)}</button>)}
        <button type="button" className="secondary" onClick={leave(close)}><Icon name="close" />{t('close')}</button>
      </div>}
    </div>
    <button ref={button} type="button" className={`voice-button voice-${status}`} onClick={press}>
      <Icon name={icons[status]} />{t(status)}</button>
  </section>
}
