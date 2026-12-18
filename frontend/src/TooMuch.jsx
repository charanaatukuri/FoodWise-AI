import Icon from './Icon.jsx'
import { dailyLimitShares, dailyLimits, kcal } from './dailyLimits.js'

const names = { added_sugars: 'added_sugars', salt: 'wiseSalt', fat: 'fat', saturated_fat: 'saturated_fat', trans_fat: 'trans_fat', energy: 'energy' }
const styles = { over: 'wise-high', half: 'wise-high', notable: 'wise-medium', small: 'wise-low' }
const icons = { over: 'alert', half: 'up', notable: 'equal', small: 'down' }

const shown = (nutrient, amount) => nutrient === 'energy'
  ? `${kcal(amount)} kcal`
  : `${Number(amount.toFixed(amount < 1 ? 2 : 1))} g`
const limitText = nutrient => shown(nutrient, dailyLimits[nutrient].amount)

function Share({ item, t }) {
  const name = t(names[item.nutrient])
  if (item.status !== 'ok') return <div className={`wise-${item.status}`}>
    <dt>{name}</dt>
    <dd><Icon name={item.status === 'missing' ? 'minus' : 'info'} />
      {t(item.status === 'missing' ? 'wise_missing' : 'wise_unclear')}</dd>
  </div>
  return <div className={styles[item.band]}>
    <dt>{name}</dt>
    <dd><Icon name={icons[item.band]} />{t('limitPacketShare', { percent: item.percent })}</dd>
    {/* The words above give the percentage, so screen readers skip the bar. */}
    <dd className="share" aria-hidden="true"><span className="filled" style={{ '--share': Math.min(item.percent, 100) / 100 }} /></dd>
    <dd className="limit-detail">{t('limitAmount', { amount: shown(item.nutrient, item.amount), limit: limitText(item.nutrient) })}</dd>
    <dd className="limit-detail">{item.band === 'over'
      ? t('limitOverInOne')
      : item.packets !== null && t('limitPackets', { count: item.packets })}</dd>
    {item.eatenPercent !== null && <dd className="limit-detail">
      {t(item.eatenOver ? 'limitEatenOver' : 'limitEaten', { percent: item.eatenPercent })}</dd>}
    {item.totalSugars && <dd className="limit-detail">{t('limitTotalSugars')}</dd>}
  </div>
}

export default function TooMuch({ packet, consumed, t }) {
  const { shares, first } = dailyLimitShares(packet, consumed)
  if (!shares.some(item => item.status !== 'missing')) return null
  let line = t('limitUnknownLine')
  if (first) {
    const name = t(names[first.nutrient]).toLowerCase()
    line = first.band === 'over' ? t('limitLineOver', { name })
      : first.packets !== null ? t('limitLine', { name, count: first.packets })
      : line
  }
  return <section className="panel wise" aria-labelledby="limit-heading">
    <h2 id="limit-heading" tabIndex={-1}><Icon name="gauge" />{t('limitTitle')}</h2>
    <p className="wise-line">{line}</p>
    <dl className="wise-levels">{shares.map(item => <Share key={item.nutrient} item={item} t={t} />)}</dl>
    <p className="analysis-note">{t('limitOtherFood')}</p>
    <p className="analysis-note">{t('limitWho')}</p>
    <p className="analysis-note">{t('limitSource')}</p>
  </section>
}
