import { useEffect, useRef } from 'react'
import Icon from '../Icon.jsx'
import { useVoice } from './VoiceProvider.jsx'

const icons = { ready: 'mic', opening: 'info', listening: 'mic', thinking: 'info', speaking: 'speaker', missed: 'alert' }

// Always on screen unless voice is turned off. The words on the button give its state, so nothing depends on colour.
export default function VoiceButton() {
  const { supported, preferences, status, asking, answering, heard, text, choices, silent, explaining, t, press, start, choose, close } = useVoice()
  const section = useRef(null)
  const panel = useRef(null)
  const button = useRef(null)
  const explanation = useRef(null)
  useEffect(() => { if (explaining) explanation.current?.focus() }, [explaining])

  const open = Boolean(explaining || heard || text)
  // The closed panel takes its buttons with it, so focus goes back to the voice button.
  // A browser that cannot listen has no such button, so focus goes to the page.
  const leave = action => () => { (button.current ?? document.getElementById('main'))?.focus(); action() }

  // The panel can cover what has the focus. Escape closes it from anywhere, and so does Tab onto a covered control.
  useEffect(() => {
    if (!open) return
    const onKey = event => {
      if (event.key !== 'Escape') return
      if (section.current?.contains(document.activeElement)) leave(close)()
      else close()
    }
    // Key up comes after the focus has moved and the page has scrolled.
    const onTab = event => {
      const focused = document.activeElement
      if (event.key !== 'Tab' || focused === document.body || section.current?.contains(focused)) return
      const control = focused.getBoundingClientRect()
      const covering = panel.current.getBoundingClientRect()
      if (control.bottom > covering.top && control.top < covering.bottom && control.right > covering.left && control.left < covering.right) close()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('keyup', onTab)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('keyup', onTab)
    }
  })

  if (!preferences.enabled) return null
  const numbered = choices.some(({ number }) => number)

  return <>
    {!supported && <p className="voice-note wrap"><Icon name="info" />{t('unsupported')}</p>}
    <section ref={section} className="voice" aria-label={t('title')}>
      {/* First here and last on screen, so Tab goes from the button to the choices above it. */}
      {supported && <button ref={button} type="button" className={`voice-button voice-${status}`} onClick={press}>
        <span className="voice-mic"><Icon name={icons[status]} /></span>{t(asking && status === 'ready' ? 'readyAnswer' : answering && status === 'listening' ? 'listeningAnswer' : status)}</button>}
      <div ref={panel} className={open ? 'voice-panel' : undefined}>
        {explaining && <>
          <h2 ref={explanation} tabIndex={-1}>{t('explainTitle')}</h2>
          <p>{t('explain')}</p>
          <p>{t('explainPrivacy')}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={leave(start)}><Icon name="mic" />{t('start')}</button>
            <button type="button" className="secondary" onClick={leave(close)}>{t('notNow')}</button>
          </div>
        </>}
        {/* The words so far change many times, so a screen reader hears only the finished sentence below. */}
        {heard && status === 'listening' && <p className="voice-live">{t('youSaid', { text: heard })}</p>}
        <div aria-live="polite">
          {heard && status !== 'listening' && <p>{t('youSaid', { text: heard })}</p>}
          {text && <p className="voice-reply">{text}</p>}
          {silent && <p>{t('noVoice')}</p>}
        </div>
        {!explaining && open && <div className={numbered ? 'actions voice-choices' : 'actions'}>
          {choices.map(({ match, label, number }) => <button key={label} type="button" className="primary"
            onClick={leave(() => choose(match))}>{number && `${number}. `}{t(label)}</button>)}
          <button type="button" className="secondary" onClick={leave(close)}><Icon name="close" />{t('close')}</button>
        </div>}
      </div>
    </section>
  </>
}
