import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import TextAnalysisResult from './TextAnalysisResult.jsx'
import { createTextAnalysisSession, prepareTextRequest } from './textAnalysis.js'

const units = ['packets', 'servings', 'g', 'mL']

export default function TextAnalysis({ assisted = false }) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'text' })
  const [text, setText] = useState('')
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState('servings')
  const [state, setState] = useState({ type: 'idle' })
  const [session] = useState(() => createTextAnalysisSession())
  const textField = useRef(null)
  const amountField = useRef(null)
  const submitButton = useRef(null)
  const resultHeading = useRef(null)
  const busy = state.type === 'loading'
  const error = state.type === 'error'

  useEffect(() => () => session.cancel(), [session])
  useEffect(() => {
    if (state.type === 'result') resultHeading.current?.focus()
    if (state.field === 'text') textField.current?.focus()
    if (state.field === 'amount') amountField.current?.focus()
    if (state.type === 'error' && !state.field && document.activeElement === document.body) {
      submitButton.current?.focus()
    }
  }, [state])

  async function submit(event) {
    event.preventDefault()
    if (session.busy) return
    const prepared = prepareTextRequest(text, amount, unit)
    if (prepared.error) {
      setState({ type: 'error', message: prepared.error, field: prepared.field })
      return
    }
    setState({ type: 'loading' })
    const next = await session.submit(prepared.body, i18n.language)
    if (next) setState(next)
  }

  function cancel() {
    session.cancel()
    submitButton.current?.focus()
    setState({ type: 'cancelled' })
  }

  return <div className={assisted ? 'analysis-screen analysis-assisted' : 'analysis-screen'}>
    <h1 tabIndex={-1}>{t('title')}</h1>
    <p className="intro">{t('entryHelp')}</p>
    <Link className="analysis-route-link" to="/scan/ingredients">{t('scanner')}</Link>
    <form className="panel" onSubmit={submit} autoComplete="off" aria-busy={busy}>
      <label htmlFor="analysis-label">{t('label')}</label>
      <p id="analysis-label-help">{t('labelHelp')}</p>
      <textarea id="analysis-label" ref={textField} rows={7} value={text} readOnly={busy}
        aria-invalid={state.field === 'text' || undefined}
        aria-describedby={state.field === 'text' ? 'analysis-label-help analysis-error' : 'analysis-label-help'}
        onChange={event => { setText(event.target.value); setState({ type: 'idle' }) }} />
      <fieldset className="analysis-quantity">
        <legend>{t('quantity')}</legend>
        <p id="analysis-quantity-help">{t('amountHelp')}</p>
        <div className="analysis-quantity-grid">
          <div>
            <label htmlFor="analysis-amount">{t('amount')}</label>
            <input id="analysis-amount" ref={amountField} inputMode="decimal" value={amount} readOnly={busy}
              aria-invalid={state.field === 'amount' || undefined}
              aria-describedby={state.field === 'amount' ? 'analysis-quantity-help analysis-error' : 'analysis-quantity-help'}
              onChange={event => { setAmount(event.target.value); setState({ type: 'idle' }) }} />
          </div>
          <div>
            <label htmlFor="analysis-unit">{t('unit')}</label>
            <select id="analysis-unit" value={unit} disabled={busy}
              onChange={event => { setUnit(event.target.value); setState({ type: 'idle' }) }}>
              {units.map(value => <option key={value} value={value}>{t(value)}</option>)}
            </select>
          </div>
        </div>
      </fieldset>
      <div className="analysis-actions">
        <button ref={submitButton} className="primary" type="submit" aria-disabled={busy}>
          {t(error && !state.field ? 'retry' : 'submit')}
        </button>
        {busy && <button className="secondary" type="button" onClick={cancel}>{t('cancel')}</button>}
      </div>
    </form>
    <div role="status">
      {busy && <p>{t('loading')}</p>}
      {state.type === 'cancelled' && <p>{t('cancelled')}</p>}
    </div>
    {error && <p id="analysis-error" className="error" role={state.field ? undefined : 'alert'}>{t(state.message)}</p>}
    {state.type === 'result' && <TextAnalysisResult result={state.data} heading={resultHeading} t={t} />}
  </div>
}
