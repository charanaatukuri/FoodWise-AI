import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import { reasonText } from './verdict.js'

// Each answer has its own icon and words, so nothing depends on the colour.
const icons = { do_not_eat: 'close', too_much_in_one_packet: 'alert', occasionally: 'info', cannot_tell: 'question', normal_amounts: 'check' }

// The address stays the same, so "go back" still leaves the result.
function show(event, panel) {
  event.preventDefault()
  const heading = document.getElementById(`${panel}-heading`)
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'start' })
}

export default function Verdict({ answer: { verdict, reasons }, t, language }) {
  // Screen readers announce only what is added to a live region that is already there.
  const [ready, setReady] = useState(false)
  useEffect(() => { setReady(true) }, [])

  return <section className={`verdict verdict-${verdict}`} aria-labelledby="verdict-heading">
    <h2 id="verdict-heading">{t('verdictQuestion')}</h2>
    <div aria-live="polite">{ready && <>
      <p className="verdict-answer"><Icon name={icons[verdict]} /><span>{t(`verdict_${verdict}`)}</span></p>
      <ul>{reasons.map(reason => <li key={reason.key}>
        <a href={`#${reason.panel}-heading`} onClick={event => show(event, reason.panel)}>
          {reasonText(reason, t, language)}<Icon name="down" /></a>
      </li>)}</ul>
    </>}</div>
    <p className="verdict-note">{t('verdictNote')}</p>
  </section>
}
