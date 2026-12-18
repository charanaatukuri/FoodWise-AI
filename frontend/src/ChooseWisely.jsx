import { useTranslation } from 'react-i18next'
import Icon from './Icon.jsx'
import { dailySaltLimit, everydayAmounts, nutrientLevels, summaryLine } from './chooseWisely.js'

export const names = { sugars: 'wiseSugar', salt: 'wiseSalt', fat: 'fat', saturated_fat: 'saturated_fat' }
export const icons = { high: 'up', medium: 'equal', low: 'down', missing: 'minus', unclear: 'info' }

export default function ChooseWisely({ printed, packet, t }) {
  const { i18n } = useTranslation()
  const { basis, levels } = nutrientLevels(printed, packet)
  const { sugar, salt } = everydayAmounts(packet)
  const line = summaryLine(levels)
  const list = new Intl.ListFormat(i18n.language === 'en' ? 'en-GB' : i18n.language)
    .format(line.nutrients.map(nutrient => t(names[nutrient]).toLowerCase()))

  return <section className="panel wise" aria-labelledby="wise-heading">
    <h2 id="wise-heading">{t('wiseTitle')}</h2>
    <p className="wise-line">{t(line.key, { list })}</p>
    <p className="wise-basis">{t(basis)}
      {basis === 'per_100_ml' && <span className="tag">{t('wiseDrink')}</span>}</p>
    <dl className="wise-levels">{levels.map(({ nutrient, level }) => <div key={nutrient} className={`wise-${level}`}>
      <dt>{t(names[nutrient])}</dt>
      <dd><Icon name={icons[level]} />{t(`wise_${level}`)}</dd>
    </div>)}</dl>
    {(sugar || salt) && <ul className="rows">
      {sugar && <li>{sugar.underHalf ? t('wiseUnderTeaspoon') : t('wiseTeaspoons', { count: sugar.teaspoons })}</li>}
      {salt && <li>{t('wiseSaltTotal', { ...salt, limit: dailySaltLimit })}</li>}
    </ul>}
    <p className="analysis-note">{t('wiseSource')}</p>
  </section>
}
