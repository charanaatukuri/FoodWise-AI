import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import Art from './Art.jsx'
import Icon from './Icon.jsx'
import { modePath, useAssisted } from './mode.js'

function FeatureCard({ to, art, title, text, action, quiet }) {
  return <article className={quiet ? 'feature' : 'feature feature-main'}>
    <div className="feature-art">{art.map(name => <Art key={name} name={name} />)}</div>
    <h2>{title}</h2>
    <p>{text}</p>
    <Link className={quiet ? 'secondary' : 'primary'} to={to}>{action}<Icon name="next" /></Link>
  </article>
}

function Features({ assisted }) {
  const { t } = useTranslation()
  return <>
    <div className="feature-grid">
      <FeatureCard to={modePath('/scan/ingredients', assisted)} art={['packet', 'magnifier']} title={t('ui.foodTitle')}
        text={t('ui.foodText')} action={t('ui.foodAction')} />
      <FeatureCard quiet to={modePath('/scan/freshness', assisted)} art={['apple', 'leaf']} title={t('ui.freshTitle')}
        text={t('ui.freshText')} action={t('ui.freshAction')} />
    </div>
    <p className="aside-link">{t('ui.noPhoto')}{' '}
      <Link to={modePath('/analyze/text', assisted)}>{t('ui.typeInstead')}</Link></p>
    <p className="aside-link">{t('ui.allergyPrompt')}{' '}
      <Link to={modePath('/my-allergies', assisted)}>{t('ui.forYouSetup')}</Link></p>
  </>
}

// Shows the product's job: a printed code on the left becomes plain words on the right.
function LabelExample() {
  const { t } = useTranslation()
  return <figure className="label-example">
    <figcaption>{t('ui.exampleCaption')}</figcaption>
    <div className="packet" lang="en">
      <p className="packet-heading">INGREDIENTS</p>
      <p>Refined wheat flour, sugar, acidity regulator <mark>(INS 330)</mark>, salt</p>
      <span className="scan" aria-hidden="true" />
    </div>
    <div className="meaning">
      <p className="meaning-code">INS 330</p>
      <p className="meaning-text">{t('ui.exampleText')}</p>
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
      <Features assisted />
      <details className="plain-details"><summary>{t('help')}</summary><p>{t('helpText')}</p></details>
    </>
  }

  return <>
    <section className="hero">
      <div className="hero-art" aria-hidden="true">
        {['leaf', 'apple', 'wheat', 'packet', 'magnifier'].map(name => <Art key={name} name={name} />)}
      </div>
      <div>
        <h1 tabIndex={-1}>{t('ui.heroTitle')}</h1>
        <p className="intro">{t('ui.heroText')}</p>
        <div className="actions">
          <Link className="primary" to="/scan/ingredients">{t('ui.foodAction')}<Icon name="next" /></Link>
          <Link className="secondary" to="/assisted">{t('ui.largerText')}</Link>
        </div>
      </div>
      <LabelExample />
    </section>
    <Features />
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
