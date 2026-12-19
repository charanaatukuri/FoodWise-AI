import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import ComparePackets, { KeptPacket, useCompare } from './ComparePackets.jsx'
import ForYou from './ForYou.jsx'
import Icon from './Icon.jsx'
import ProductSource from './ProductSource.jsx'
import TextAnalysisResult from './TextAnalysisResult.jsx'
import { hasLabelContent } from './labelContent.js'
import { withCheckedDates } from './labelFacts.js'
import { modePath, useAssisted } from './mode.js'
import { loadAllergies } from './personalCheck.js'
import { Gallery, Notice, Steps } from './parts.jsx'
import { createTextAnalysisSession, prepareTextRequest } from './textAnalysis.js'
import { verdictFor } from './verdict.js'
import { useAnnounce, useVoiceActions } from './voice/VoiceProvider.jsx'

const units = ['packets', 'servings', 'g', 'mL']
const noPhotos = []

// Opened directly for typing, or from LabelScan with photos and any text read from them.
// A product found by barcode is analysed at once. Its text can still be edited afterwards.
export default function TextAnalysis({ initialText = '', photos = noPhotos, read = false, needsRetake = false, product = null, onBack }) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'text' })
  const { t: app } = useTranslation()
  const assisted = useAssisted()
  const { kept, setKept, startScan } = useCompare()
  const [text, setText] = useState(initialText)
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState('servings')
  const [state, setState] = useState({ type: 'idle' })
  const [session] = useState(() => createTextAnalysisSession())
  const [allergies] = useState(() => loadAllergies())
  // End dates that the user checked against the packet. They change the verdict and what voice says.
  const [checkedDates, setCheckedDates] = useState({})
  const textField = useRef(null)
  const amountField = useRef(null)
  const submitButton = useRef(null)
  const heading = useRef(null)
  const resultHeading = useRef(null)
  const analyzed = useRef(null)
  const busy = state.type === 'loading'
  const announce = useAnnounce()
  const error = state.type === 'error'

  useEffect(() => () => session.cancel(), [session])
  useEffect(() => { if (onBack) heading.current?.focus() }, [])
  useEffect(() => {
    if (state.type === 'result') resultHeading.current?.focus()
    if (state.type === 'editing') textField.current?.focus()
    if (state.field === 'text') textField.current?.focus()
    if (state.field === 'amount') amountField.current?.focus()
    if (state.type === 'error' && !state.field && document.activeElement === document.body) {
      submitButton.current?.focus()
    }
  }, [state])

  async function submit(event) {
    event?.preventDefault()
    if (session.busy) return
    const prepared = prepareTextRequest(text, amount, unit)
    if (prepared.error) {
      setState({ type: 'error', message: prepared.error, field: prepared.field })
      return
    }
    setState({ type: 'loading' })
    setCheckedDates({})
    analyzed.current = { body: prepared.body, locale: i18n.language }
    const next = await session.submit(prepared.body, i18n.language)
    if (!next) return
    setState(named(next))
    if (next.type === 'error') announce({ say: `text.${next.message}` })
    else announce({ ready: true })
  }

  // The name identifies the packet in a comparison.
  const named = next => product?.productName && next.type === 'result'
    ? { ...next, data: { ...next.data, productName: product.productName } } : next

  useEffect(() => { if (product) submit() }, [])

  // Explanations are written by the service in one language, so a new language needs a new analysis.
  useEffect(() => {
    const last = analyzed.current
    if (!last || last.locale === i18n.language || !['result', 'loading'].includes(state.type)) return
    analyzed.current = { body: last.body, locale: i18n.language }
    session.cancel()
    setState({ type: 'loading' })
    session.submit(last.body, i18n.language).then(next => { if (next) setState(named(next)) })
  }, [i18n.language, session, state.type])

  function cancel() {
    session.cancel()
    submitButton.current?.focus()
    setState({ type: 'cancelled' })
  }

  const checked = state.type === 'result' ? withCheckedDates(state.data, checkedDates) : undefined

  // A barcode product opens on its result, so the step before that is the scan.
  useVoiceActions({
    result: checked && (() => ({ result: checked, allergies })),
    comparing: (checked && kept && kept !== state.data) || undefined,
    loading: busy || undefined,
    continue: busy || state.type === 'result' ? undefined : () => {
      const { error: problem } = prepareTextRequest(text, amount, unit)
      submit()
      return problem ? `text.${problem}` : 'text.loading'
    },
    retake: onBack && photos.length && !busy ? () => {
      onBack(text)
      return { say: 'backToPhotos' }
    } : undefined,
    // Two packets are compared aloud. With one, the first is kept and a new scan starts.
    compare: state.type !== 'result' ? undefined : kept && kept !== state.data
      ? () => ({ first: kept, second: state.data }) : () => { startScan(state.data) },
    go_back: busy ? cancel : state.type === 'result' && !product ? () => setState({ type: 'editing' })
      : onBack && (() => onBack(product ? null : text)),
  })

  // Advice only. The text can still be analysed.
  const nothingFound = read && !hasLabelContent(text)
  const steps = product ? [app('ui.stepBarcode'), app('ui.stepResult')] : onBack
    ? [app('ui.stepPhoto'), app('ui.stepCheck'), app('ui.stepResult')]
    : [app('ui.stepType'), app('ui.stepResult')]
  const result = state.type === 'result'
  const progress = <Steps labels={steps} current={steps.length - (result ? 1 : 2)} />

  const source = product && text === product.labelText
    ? <ProductSource product={product} onPhoto={() => onBack(null)} t={app} language={i18n.language} /> : null

  if (result) {
    // A result that was just kept is never compared with itself.
    const comparing = kept && kept !== state.data
    return <div className="analysis-screen">
      {progress}
      <TextAnalysisResult result={state.data} heading={resultHeading} t={t} photos={photos} language={i18n.language}
        source={source} verdict={verdictFor(checked, allergies)}
        checkedDates={checkedDates} onCheckDate={(index, date) => setCheckedDates(dates => ({ ...dates, [index]: date }))}
        forYou={<ForYou result={state.data} chosen={allergies} t={app} language={i18n.language} />}
        comparison={comparing && <ComparePackets first={kept} second={state.data} t={t} />} />
      <div className="actions">
        <button type="button" className="secondary" onClick={() => setState({ type: 'editing' })}>
          <Icon name="pencil" />{app('ui.editText')}</button>
        {!comparing && <button type="button" className="secondary" onClick={() => startScan(state.data)}>
          <Icon name="plus" />{t('compareStart')}</button>}
        <Link className="primary" to={modePath('/', assisted)} onClick={() => setKept(null)}>{app('ui.finish')}</Link>
      </div>
    </div>
  }

  return <div className="analysis-screen">
    {progress}
    <h1 ref={heading} tabIndex={-1}>{product ? product.productName || app('ui.unnamedProduct') : app(read ? 'ui.checkTitle' : 'ui.typeLabel')}</h1>
    <div role="status">
      {nothingFound ? <Notice tone="warn"><p>{app('ui.nothingFound')}</p></Notice>
        : needsRetake && <p>{app('ui.unreadableText')}</p>}
    </div>
    <p className="intro">{product ? app('ui.fromOff') : read ? app('ui.checkHelp') : t('entryHelp')}</p>
    <KeptPacket />
    <div className={photos.length ? 'review-grid' : undefined}>
      <Gallery files={photos} />
      <form onSubmit={submit} autoComplete="off" aria-busy={busy}>
        <label htmlFor="analysis-label">{t('label')}</label>
        <p id="analysis-label-help">{t('labelHelp')}</p>
        <textarea id="analysis-label" ref={textField} rows={9} value={text} readOnly={busy}
          aria-invalid={state.field === 'text' || undefined}
          aria-describedby={state.field === 'text' ? 'analysis-label-help analysis-error' : 'analysis-label-help'}
          // Browsers scroll only the cursor into view, so the voice bar could hide the lower half of the box.
          onFocus={event => event.currentTarget.scrollIntoView({ block: 'nearest' })}
          onChange={event => { setText(event.target.value); setState({ type: 'idle' }) }} />
        <details className="plain-details" open={state.field === 'amount' || undefined}>
          <summary>{t('quantity')}</summary>
          <p id="analysis-quantity-help">{t('amountHelp')}</p>
          <div className="quantity-grid">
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
        </details>
        {error && state.field && <p id="analysis-error" className="error">{t(state.message)}</p>}
        <div className="actions">
          {onBack && <button type="button" className="secondary" disabled={busy} onClick={() => onBack(product ? null : text)}>
            <Icon name="back" />{app('ui.back')}</button>}
          <button ref={submitButton} className="primary" type="submit" aria-disabled={busy}>
            {error && !state.field ? t('retry') : app('ui.analyze')}<Icon name="next" />
          </button>
          {busy && <button className="secondary" type="button" onClick={cancel}>{t('cancel')}</button>}
        </div>
      </form>
    </div>
    <p role="status" className={busy ? 'loading' : undefined}>
      {busy && t('loading')}{state.type === 'cancelled' && t('cancelled')}
    </p>
    {error && !state.field && <Notice tone="warn" role="alert" title={app('ui.problem')}>
      <p>{t(state.message)}</p>
    </Notice>}
    {!onBack && <p className="aside-link">
      <Link to={modePath('/scan/ingredients', assisted)}>{t('scanner')}</Link></p>}
  </div>
}
