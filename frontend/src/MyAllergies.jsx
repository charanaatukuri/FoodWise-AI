import { useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import Icon from './Icon.jsx'
import { modePath, useAssisted } from './mode.js'
import { allergyChoices, loadAllergies, saveAllergies } from './personalCheck.js'
import { useVoiceActions } from './voice/VoiceProvider.jsx'

// What each choice also finds, or cannot find, in the allergen data.
const hints = { gluten: 'ui.allergyHintGluten', tree_nuts: 'ui.allergyHintNuts', crustacean: 'ui.allergyHintCrustacean',
  mollusc: 'ui.allergyHintMollusc' }

export default function MyAllergies() {
  const { t } = useTranslation()
  const assisted = useAssisted()
  const [chosen, setChosen] = useState(() => loadAllergies())
  const [saved, setSaved] = useState(null)

  function choose(next) {
    const stored = saveAllergies(next)
    setSaved(stored)
    setChosen(allergyChoices.filter(item => next.includes(item)))
    return stored
  }
  const toggle = (key, checked) => choose(checked ? [...chosen, key] : chosen.filter(item => item !== key))

  useVoiceActions({ save_allergies: keys => choose([...chosen, ...keys]) })

  return <>
    <h1 tabIndex={-1}>{t('ui.myAllergies')}</h1>
    <p className="intro">{t('ui.allergiesIntro')}</p>
    <fieldset className="allergy-choices">
      <legend>{t('ui.allergiesLegend')}</legend>
      <ul>{allergyChoices.map(key => <li key={key}>
        <input type="checkbox" id={`allergy-${key}`} checked={chosen.includes(key)}
          aria-describedby={hints[key] ? `allergy-${key}-hint` : undefined}
          onChange={event => toggle(key, event.target.checked)} />
        <label htmlFor={`allergy-${key}`}>
          {t(`text.${key}`)}
          {hints[key] && <span id={`allergy-${key}-hint`} className="allergy-hint">{t(hints[key])}</span>}
        </label>
      </li>)}</ul>
    </fieldset>
    <p role="status" className={saved === false ? 'error' : 'allergy-saved'}>
      {saved === true && <><Icon name="check" />{t('ui.allergiesSaved')}</>}
      {saved === false && t('ui.allergiesNotSaved')}
    </p>
    <div className="actions">
      <Link className="primary" to={modePath('/scan/ingredients', assisted)}>{t('ui.foodAction')}<Icon name="next" /></Link>
      <Link className="secondary" to={modePath('/analyze/text', assisted)}>{t('ui.typeInstead')}</Link>
    </div>
  </>
}
