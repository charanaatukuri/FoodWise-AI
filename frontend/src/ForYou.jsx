import { Link } from 'react-router'
import Icon from './Icon.jsx'
import { modePath, useAssisted } from './mode.js'
import { matchAllergies } from './personalCheck.js'

const listOf = (names, language) => {
  try {
    return new Intl.ListFormat(language, { type: 'conjunction' }).format(names)
  } catch {
    return names.join(', ')
  }
}

const summaries = {
  noMatch: 'ui.forYouNoMatch',
  notChecked: 'ui.forYouNotChecked',
  uncertain: 'ui.forYouUncertain',
  unclearNames: 'ui.forYouUnclear',
}

const sentences = {
  contains: 'ui.forYouContains',
  labelMay: 'ui.forYouLabelMay',
  ingredients: 'ui.forYouIngredients',
}

// Each state has its own icon and words, so the meaning never depends on colour.
export default function ForYou({ result, chosen, t, language }) {
  const assisted = useAssisted()
  const check = matchAllergies(result, chosen)
  const name = key => t(`text.${key}`).toLocaleLowerCase(language)
  const settings = modePath('/my-allergies', assisted)

  if (check.status === 'noChoice') {
    return <section className="panel for-you" aria-labelledby="for-you-heading">
      <h2 id="for-you-heading" tabIndex={-1}><Icon name="info" />{t('ui.forYouTitle')}</h2>
      <p>{t('ui.forYouNoChoice')}</p>
      <p><Link className="text-button" to={settings}>{t('ui.forYouSetup')}</Link></p>
    </section>
  }

  const yours = <p className="for-you-yours">
    {t('ui.forYouYours', { list: listOf(check.chosen.map(key => t(`text.${key}`)), language) })}{' '}
    <Link className="text-button" to={settings}>{t('ui.forYouChange')}</Link>
  </p>

  if (check.status !== 'match') {
    return <section className="panel for-you" aria-labelledby="for-you-heading">
      <h2 id="for-you-heading" tabIndex={-1}><Icon name="info" />{t('ui.forYouTitle')}</h2>
      <p className="for-you-summary">{t(summaries[check.status])}</p>
      {yours}
    </section>
  }

  return <section className="panel for-you for-you-match" aria-labelledby="for-you-heading">
    <h2 id="for-you-heading" tabIndex={-1}><Icon name="alert" />{t('ui.forYouTitle')}</h2>
    <ul className="for-you-list">{check.matches.map(match => {
      const allergen = name(match.allergen)
      const avoided = listOf(match.chosen.map(name), language)
      // A direct match already names the allergen, so "you chose" is added when a group matched.
      const named = match.level === 'contains' || match.chosen.some(key => key !== match.allergen)
      return <li key={match.allergen} className={`for-you-${match.level}`}>
        <Icon name={match.level === 'ingredients' ? 'info' : 'alert'} />
        <p>
          <strong>{t(sentences[match.level], { allergen })}</strong>
          {named && <> {t('ui.forYouChose', { chosen: avoided })}</>}
          {match.level !== 'contains' && <> {t('ui.forYouCheck')}</>}
        </p>
      </li>
    })}</ul>
    {check.unclear && <p>{t('ui.forYouUnclear')}</p>}
    {yours}
  </section>
}
