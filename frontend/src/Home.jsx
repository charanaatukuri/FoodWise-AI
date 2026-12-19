import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ScanArt } from './Art.jsx'
import Icon from './Icon.jsx'
import { modePath, useAssisted } from './mode.js'

function Shortcut({ to, icon, note, children }) {
  return <Link className="shortcut" to={to}>
    <Icon name={icon} />
    <span>{note && <small>{note} </small>}<strong>{children}</strong></span>
    <Icon name="next" />
  </Link>
}

function ScanCard({ assisted }) {
  const { t } = useTranslation()
  return <article className="feature">
    <ScanArt />
    <h2>{t('ui.foodTitle')}</h2>
    <p>{t('ui.foodText')}</p>
    <Link className="primary" to={modePath('/scan/ingredients', assisted)}>{t('ui.foodAction')}<Icon name="next" /></Link>
  </article>
}

function Shortcuts({ assisted }) {
  const { t } = useTranslation()
  return <div className="shortcuts">
    <Shortcut to={modePath('/analyze/text', assisted)} icon="pencil" note={t('ui.noPhoto')}>{t('ui.typeInstead')}</Shortcut>
    <Shortcut to={modePath('/my-allergies', assisted)} icon="shield" note={t('ui.allergyPrompt')}>{t('ui.forYouSetup')}</Shortcut>
    {!assisted && <Shortcut to="/assisted" icon="text">{t('ui.largerText')}</Shortcut>}
  </div>
}

// Shows the product's job: a printed code becomes plain words.
function LabelExample() {
  const { t } = useTranslation()
  return <figure className="label-example">
    <figcaption>{t('ui.exampleCaption')}</figcaption>
    <div className="example-pair">
      <div className="packet" lang="en">
        <p className="packet-heading">INGREDIENTS</p>
        <p>Refined wheat flour, sugar, acidity regulator <mark>(INS 330)</mark>, salt</p>
      </div>
      <Icon name="down" />
      <div className="meaning">
        <p className="meaning-code">INS 330</p>
        <p className="meaning-text">{t('ui.exampleText')}</p>
      </div>
    </div>
  </figure>
}

export default function Home() {
  const { t } = useTranslation()
  const assisted = useAssisted()

  if (assisted) {
    return <>
      <h1 tabIndex={-1}>{t('assistedTitle')}</h1>
      <p className="intro">{t('assistedIntro')}</p>
      <ScanCard assisted />
      <Shortcuts assisted />
      <details className="plain-details"><summary>{t('help')}</summary><p>{t('helpText')}</p></details>
    </>
  }

  return <>
    <section className="welcome">
      <div>
        <h1 tabIndex={-1}>{t('ui.heroTitle')}</h1>
        <p className="intro">{t('ui.heroText')}</p>
      </div>
      <ScanCard />
    </section>
    <Shortcuts />
    <LabelExample />
    <section className="home-section">
      <h2>{t('ui.howTitle')}</h2>
      <ol className="how">{[1, 2, 3].map(step => <li key={step}>
        <span aria-hidden="true">{step}</span>
        <div><h3>{t(`ui.how${step}Title`)}</h3><p>{t(`ui.how${step}Text`)}</p></div>
      </li>)}</ol>
    </section>
    <section className="home-section home-split">
      <div>
        <h2>{t('ui.languageTitle')}</h2>
        <p>{t('ui.languageText')}</p>
        <p className="scripts"><span lang="en">Food</span><span lang="te">ఆహారం</span><span lang="hi">भोजन</span></p>
      </div>
      <div>
        <h2>{t('ui.safetyTitle')}</h2>
        <ul className="safety">{[1, 2, 3].map(tip => <li key={tip}><Icon name="check" />{t(`ui.safety${tip}`)}</li>)}</ul>
      </div>
    </section>
  </>
}
