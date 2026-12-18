import { useId, useState } from 'react'
import Icon from './Icon.jsx'
import { countdown, isEndDate, longDate } from './labelFacts.js'

function EndDate({ item, checked, onCheck, t }) {
  const [value, setValue] = useState(checked ?? item.date ?? '')
  const [confirmed, setConfirmed] = useState(Boolean(checked))
  const id = useId()
  const left = confirmed ? countdown(item.kind, value) : null

  return <li>
    <p><strong>{t(`date_${item.kind}`)}</strong></p>
    <p dir="auto">{item.original_text}</p>
    {item.status === 'unreadable' && <p>{t('dateUnreadable')}</p>}
    {item.status === 'calculated' && <p>{t('dateCalculated')}</p>}
    {item.order_assumed && <p>{t('dateOrder')}</p>}
    {item.precision === 'month' && <p>{t('dateMonthOnly')}</p>}
    {longDate(value) && <p className="analysis-date">{longDate(value)}</p>}
    <label htmlFor={id}>{t('dateCheck')}</label>
    <input id={id} type="date" min="2000-01-01" max="2099-12-31" value={value}
      onChange={event => { setValue(event.target.value); setConfirmed(false) }} />
    <button type="button" className="secondary" disabled={!value} onClick={() => { setConfirmed(true); onCheck(value) }}>
      {t('dateConfirm')}
    </button>
    <p role="status" className="analysis-countdown">
      {left && t(left.key).replace('{days}', left.days)}
    </p>
  </li>
}

// checked holds the dates that the user confirmed, by their place in dates.
export default function PrintedDates({ dates, warnings, checked = {}, onCheck = () => {}, t }) {
  const rows = Array.isArray(dates) ? dates : []
  if (!rows.length) return null
  const reversed = Array.isArray(warnings) && warnings.some(item => item.code === 'end_date_before_start_date')
  return <section className="panel analysis-section">
    <h3 id="dates-heading" tabIndex={-1}><Icon name="calendar" />{t('dates')}</h3>
    <p>{t('datesNotice')}</p>
    {reversed && <p className="error">{t('dateReversed')}</p>}
    <ul className="rows">
      {rows.map((item, index) => isEndDate(item.kind) && <EndDate key={index} item={item} checked={checked[index]}
        onCheck={date => onCheck(index, date)} t={t} />)}
      {rows.filter(item => !isEndDate(item.kind)).map((item, index) => <li key={`start-${index}`}>
        <p><strong>{t(`date_${item.kind}`)}</strong> · {longDate(item.date) ?? t('unknown')}</p>
        <p dir="auto">{item.original_text}</p>
      </li>)}
    </ul>
    <p className="analysis-note">{t('remindersSoon')}</p>
  </section>
}
