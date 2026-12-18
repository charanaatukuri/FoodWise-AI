import { longDate } from './labelFacts.js'
import { Notice } from './parts.jsx'

// Says where the label text came from, and what the product record does not have.
export default function ProductSource({ product, onPhoto, t, language }) {
  const details = [product.brands, product.quantity].filter(Boolean).join(' · ')
  const list = new Intl.ListFormat(language === 'en' ? 'en-GB' : language)
    .format(product.omitted.map(key => t(`text.${key}`)))
  return <Notice title={product.productName || t('ui.unnamedProduct')}>
    {details && <p>{details}</p>}
    <p><strong>{t('ui.fromOff')}</strong>
      {product.savedOn && ` · ${t('ui.savedCopy', { date: longDate(product.savedOn, language) })}`}</p>
    {product.omitted.length > 0 && <p>{t('ui.valuesOmitted', { list })}</p>}
    {product.missing.includes('ingredients') && <p>{t('ui.noProductIngredients')}</p>}
    {product.missing.includes('nutrition') && <p>{t('ui.noProductNutrition')}</p>}
    {product.missing.length > 0 && <button type="button" className="secondary" onClick={onPhoto}>{t('ui.photoInstead')}</button>}
  </Notice>
}
