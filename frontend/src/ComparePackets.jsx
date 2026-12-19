import { createContext, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { icons, names } from './ChooseWisely.jsx'
import Icon from './Icon.jsx'
import { countKey } from './labelFacts.js'
import { comparePackets, labelPreview, packetFacts } from './comparePackets.js'
import { Notice } from './parts.jsx'
import { useVoiceActions } from './voice/VoiceProvider.jsx'

// App holds the first result in memory only. A page refresh clears it.
export const CompareContext = createContext(null)
export const useCompare = () => useContext(CompareContext)

// The pressed button disappears, so focus moves to the screen heading.
const focusHeading = () => document.querySelector('main h1')?.focus()

export function KeptPacket() {
  const { t } = useTranslation(undefined, { keyPrefix: 'text' })
  const { kept, setKept } = useCompare()
  useVoiceActions({ kept: kept || undefined })
  if (!kept) return null
  return <Notice title={t('compareKept')}>
    <p dir="auto">{labelPreview(kept.original_text)}</p>
    <p>{t('compareAddSecond')}</p>
    <button type="button" className="secondary" onClick={() => { setKept(null); focusHeading() }}>
      <Icon name="close" />{t('compareRemove', { number: 1 })}</button>
  </Notice>
}

function Amount({ item, t }) {
  const { level, grams, qualifier } = item
  return <>
    {grams !== null && <span className="compare-grams">{qualifier} {Number(grams.toFixed(4))} {t('g')}</span>}
    <span className="compare-level"><Icon name={icons[level]} />{t(`wise_${level}`)}</span>
  </>
}

export default function ComparePackets({ first, second, t }) {
  const { setKept, startScan } = useCompare()
  const packets = [packetFacts(first), packetFacts(second)]
  const verdicts = comparePackets(...packets)
  const verdict = ({ nutrient, lower }) => t(
    lower === 'unknown' ? 'compareUnknown' : lower === 'same' ? 'compareSame' : 'compareLower',
    { nutrient: t(names[nutrient]), number: lower },
  )

  return <section className="panel compare" aria-labelledby="compare-heading">
    <h2 id="compare-heading"><Icon name="equal" />{t('compareTitle')}</h2>
    <ul className="compare-verdicts">
      {verdicts.map(item => <li key={item.nutrient}>{verdict(item)}</li>)}
    </ul>
    {verdicts.some(({ lower }) => lower === 'unknown') && <p>{t('compareWhy')}</p>}
    {/* Explicit roles keep this a table for screen readers when phones show each row as a block. */}
    <table className="nutrition" role="table" style={{ '--columns': 2 }}>
      <thead role="rowgroup"><tr role="row">
        <th role="columnheader" scope="col">{t('nutrient')}</th>
        {packets.map(({ basis, calculated }, index) => <th key={index} role="columnheader" scope="col">
          {t('comparePacket', { number: index + 1 })}
          <span className="compare-basis">{t(basis)}</span>
          {calculated && <span className="compare-basis">{t('wiseCalculated')}</span>}
          {basis === 'per_100_ml' && <span className="compare-basis">{t('wiseDrink')}</span>}
        </th>)}
      </tr></thead>
      <tbody role="rowgroup">
        <tr role="row">
          <th role="rowheader" scope="row">{t('label')}</th>
          {packets.map(({ preview }, index) => <td key={index} role="cell" dir="auto" className="compare-text">{preview}</td>)}
        </tr>
        {packets[0].levels.map(({ nutrient }, row) => <tr key={nutrient} role="row">
          <th role="rowheader" scope="row">{t(names[nutrient])}</th>
          {packets.map(({ levels }, index) => <td key={index} role="cell" className={`wise-${levels[row].level}`}>
            <Amount item={levels[row]} t={t} /></td>)}
        </tr>)}
        <tr role="row">
          <th role="rowheader" scope="row">{t('overviewIngredients')}</th>
          {packets.map(({ ingredients }, index) => <td key={index} role="cell">
            {ingredients.total ? t(countKey(ingredients), ingredients) : t('notFound')}</td>)}
        </tr>
      </tbody>
    </table>
    <p className="analysis-note">{t('compareNote')} {t('wiseSource')}</p>
    <div className="actions">
      <button type="button" className="secondary" onClick={() => { setKept(null); focusHeading() }}>
        <Icon name="close" />{t('compareRemove', { number: 1 })}</button>
      <button type="button" className="secondary" onClick={() => startScan(first)}>
        <Icon name="close" />{t('compareRemove', { number: 2 })}</button>
      <button type="button" className="secondary" onClick={() => startScan(null)}>{t('compareRestart')}</button>
    </div>
  </section>
}
