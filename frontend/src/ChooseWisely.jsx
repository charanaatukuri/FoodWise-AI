import { useTranslation } from 'react-i18next'
import Icon from './Icon.jsx'
import { meterParts } from './motion.js'
import { dailySaltLimit, everydayAmounts, nutrientLevels, summaryLine } from './chooseWisely.js'

export const names = { sugars: 'wiseSugar', salt: 'wiseSalt', fat: 'fat', saturated_fat: 'saturated_fat' }
export const icons = { high: 'up', medium: 'equal', low: 'down', missing: 'minus', unclear: 'info' }

// The words beside it give the level, so screen readers skip the meter.
function Meter({ level }) {
  if (!meterParts[level]) return null
  return <span className="meter" aria-hidden="true">{[1, 2, 3].map(part =>
    <span key={part}>{part <= meterParts[level] && <span className="filled" />}</span>)}</span>
}

export default function ChooseWisely({ printed, packet, per100, warnings, t }) {
  const { i18n } = useTranslation()
  const { basis, calculated, levels } = nutrientLevels(printed, packet, per100, warnings)
  // Without a printed basis nothing can be rated, so "Per 100 g" would be a false claim.
  const unstated = !calculated && printed.length > 0 && printed.every(row => row.basis === 'unknown')
  const { sugar, salt } = everydayAmounts(packet)
  const line = summaryLine(levels)
  const list = new Intl.ListFormat(i18n.language === 'en' ? 'en-GB' : i18n.language)
    .format(line.nutrients.map(nutrient => t(names[nutrient]).toLowerCase()))

  return <section className="panel wise" aria-labelledby="wise-heading">
    <h2 id="wise-heading">{t('wiseTitle')}</h2>
    <p className="wise-line">{t(line.key, { list })}
      {levels.some(({ check }) => check) && ` ${t('wiseCheckNumbers')}`}</p>
    <p className="wise-basis">{t(unstated ? 'checkBasis' : basis)}
      {calculated && <span className="tag">{t('wiseCalculated')}</span>}
      {basis === 'per_100_ml' && <span className="tag">{t('wiseDrink')}</span>}</p>
    <dl className="wise-levels">{levels.map(({ nutrient, level, check }) => <div key={nutrient} className={`wise-${level}`}>
      <dt>{t(names[nutrient])}</dt>
      <dd><Icon name={icons[level]} />{t(`wise_${level}`)}<Meter level={level} /></dd>
      {check && <dd className="number-check"><Icon name="alert" />{t('check_this_number')}</dd>}
    </div>)}</dl>
    {(sugar || salt) && <ul className="rows">
      {sugar && <li>{sugar.underHalf ? t('wiseUnderTeaspoon') : t('wiseTeaspoons', { count: sugar.teaspoons })}</li>}
      {salt && <li>{t('wiseSaltTotal', { ...salt, limit: dailySaltLimit })}</li>}
    </ul>}
    <p className="analysis-note">{t('wiseSource')}</p>
  </section>
}
