import ChooseWisely from './ChooseWisely.jsx'
import Icon from './Icon.jsx'
import NutritionTable, { NumberChecks } from './NutritionTable.jsx'
import PrintedDates from './PrintedDates.jsx'
import TooMuch from './TooMuch.jsx'
import Verdict from './Verdict.jsx'
import { Gallery } from './parts.jsx'
import { countIngredients, countKey, declaredAllergens, familiarAmount, isEndDate, longDate } from './labelFacts.js'
import { useAssisted } from './mode.js'
import { useCountUp } from './motion.js'
import { safeEvidenceUrl } from './textAnalysis.js'

const items = value => Array.isArray(value) ? value : []
const translated = (t, key) => t(key || 'unknown', { defaultValue: t('unknown') })
const unitLabel = (t, unit) => unit ? t(unit, { defaultValue: unit }) : ''
const statusLabel = (t, status) => translated(t, status === 'unavailable' ? 'unavailableStatus' : status)
const plainQuantity = (value, unit, t) => [value, unitLabel(t, unit)].filter(Boolean).join(' ')
const quantity = (value, unit, t, nutrient) => {
  if (typeof value !== 'string') return t('unknown')
  const familiar = familiarAmount(nutrient, value, unit)
  return familiar
    ? `${plainQuantity(familiar.value, familiar.unit, t)} (${plainQuantity(value, unit, t)})`
    : plainQuantity(value, unit, t)
}

function printedAmount(amount, t) {
  if (amount?.status === 'trace') return t('trace')
  if (amount?.status !== 'number' || typeof amount.original_value !== 'string') return t('unknown')
  return [amount.qualifier, amount.original_value, amount.original_unit].filter(Boolean).join(' ')
}

function totalAmount(row, t) {
  if (row.status === 'value') return quantity(row.value, row.unit, t, row.nutrient)
  if (row.status !== 'bounded') return t('unknown')
  const { lower, upper } = row
  const parts = []
  if (lower) parts.push(`${lower.inclusive ? '≥' : '>'} ${quantity(lower.value, row.unit, t, row.nutrient)}`)
  if (upper) parts.push(`${upper.inclusive ? '≤' : '<'} ${quantity(upper.value, row.unit, t, row.nutrient)}`)
  return parts.join(` ${t('range')} `) || t('unknown')
}

function Warnings({ warnings, t }) {
  const codes = [...new Set(items(warnings).map(warning => warning.code).filter(Boolean))]
  if (!codes.length) return null
  return <details className="analysis-details">
    <summary>{t('warnings')}</summary>
    <ul>{codes.map(code => <li key={code}>{t(code, { defaultValue: t('warningFallback') })} <code>{code}</code></li>)}</ul>
  </details>
}

function References({ sources, t }) {
  if (!items(sources).length) return null
  return <details className="analysis-details">
    <summary>{t('references')}</summary>
    <ul lang="en">{sources.map(source => {
      const href = safeEvidenceUrl(source.url)
      return <li key={source.id}>
        {href ? <a href={href} rel="noreferrer">{source.title}</a> : source.title}
        <p>{[source.publisher, source.jurisdiction, source.version_or_date, source.locator].filter(Boolean).join(' · ')}</p>
        <p>{source.evidence_limitations}</p>
      </li>
    })}</ul>
  </details>
}

function Health({ health, t }) {
  const findings = items(health?.findings)
  if (!findings.length) return null
  return <div className="analysis-health">
    {findings.map((finding, index) => <div key={index}>
      <h4>{translated(t, `topic_${finding.topic}`)}</h4>
      <p>{finding.explanation}</p>
      <details className="analysis-details">
        <summary>{t('healthLimits')}</summary>
        <p>{finding.limitations}</p>
        <References sources={finding.sources} t={t} />
      </details>
    </div>)}
  </div>
}

function PossibleAllergens({ evidence, t }) {
  const rows = items(evidence).filter(row => items(row.candidates).length)
  return <div className="allergen-box allergen-possible">
    <h4><Icon name="info" />{t('possibleAllergens')}</h4>
    <p>{t(rows.length ? 'possibleAllergensHelp' : 'possibleNone')}</p>
    {rows.length > 0 && <ul className="rows">{rows.map((row, index) => <li key={index}>
      <p><strong>{[...new Set(row.candidates.map(found => translated(t, found.allergen)))].join(', ')}</strong>
        {row.kind === 'ambiguous' && ` · ${t('ambiguous')}`}</p>
      <p dir="auto">{row.original_text}</p>
    </li>)}</ul>}
  </div>
}

// Tier 2 shows what an ingredient is. It never shows health information.
const tierTwoKind = (entry, t) => entry.additive_classes.length
  ? entry.additive_classes.map(key => translated(t, key)).join(', ')
  : translated(t, `category_${entry.category}`)

export function OpenFoodFactsCredit({ t }) {
  return <p className="analysis-note">{t('offCredit')}{' '}
    <a href="https://world.openfoodfacts.org" rel="noreferrer">Open Food Facts</a>{' · '}
    <a href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noreferrer">ODbL</a></p>
}

const tags = {
  confirmed: 'explained', recognised: 'recognised', spelling: 'checkSpelling', conflict: 'conflict', ambiguous: 'ambiguous',
}

function IngredientList({ nodes, t, language }) {
  if (!items(nodes).length) return null
  return <ol className="ingredients">{nodes.map((node, index) => {
    const original = node.ingredient ?? node
    const candidates = items(node.candidates)
    const confirmed = node.status === 'confirmed' && candidates[0]
    const entry = node.status === 'recognised' ? node.recognised : null
    const codes = items(original.additive_codes).map(code => code.original_text)
    const purpose = items(node.health?.findings).find(finding => finding.topic === 'purpose')?.explanation
      ?? (confirmed && items(confirmed.functional_categories).map(key => translated(t, key)).join(', '))
    return <li key={index}>
      <details className="ingredient">
        <summary>
          <span className="ingredient-name">
            <strong dir="auto">{original.name || original.original_text}</strong>
            {confirmed && <span lang="en">{[confirmed.canonical_name, ...codes].join(' · ')}</span>}
            {entry && <span lang={entry.names[language] ? language : 'en'}>{[entry.names[language] ?? entry.names.en, ...codes].join(' · ')}</span>}
          </span>
          <span className={confirmed ? 'tag' : entry ? 'tag tag-recognised' : 'tag tag-unsure'}>
            {t(tags[confirmed || node.status !== 'confirmed' ? node.status : 'ambiguous'] ?? 'notInList')}</span>
          <span className="ingredient-purpose">{
            entry ? `${tierTwoKind(entry, t)}. ${t('noCheckedHealth')}`
              : node.suggestion ? t('probably', { name: node.suggestion })
                : purpose || t('unknownIngredient')}</span>
        </summary>
        <div className="ingredient-body">
          {items(original.percentages).length > 0 && <p>{t('printedShare')}{' '}
            {original.percentages.map(value => value + '%').join(', ')}</p>}
          {entry && <><p>{tierTwoKind(entry, t)}. {t('noCheckedHealth')}</p><OpenFoodFactsCredit t={t} /></>}
          {node.suggestion && <p>{t('probably', { name: node.suggestion })}</p>}
          {!node.suggestion && items(node.spelling_hints).length > 0 && <p>{t('spellingHint')} <span lang="en">{node.spelling_hints.join(', ')}</span></p>}
          <Health health={node.health} t={t} />
          {candidates.length > 0 && <details className="analysis-details">
            <summary>{t(confirmed ? 'evidence' : 'candidates')}</summary>
            <ul>{candidates.map(record => <li key={record.id}>
              {!confirmed && <strong lang="en">{record.canonical_name}</strong>}
              {items(record.functional_categories).length > 0 &&
                <p>{record.functional_categories.map(key => translated(t, key)).join(', ')}</p>}
              <References sources={record.sources} t={t} />
            </li>)}</ul>
          </details>}
          <p>{t('label')}: <span dir="auto">{original.original_text}</span></p>
        </div>
      </details>
      <IngredientList nodes={node.children} t={t} language={language} />
    </li>
  })}</ol>
}

// Screen readers get the final count at once. Only the visible number runs up.
function ExplainedCount({ counts, t }) {
  const shown = useCountUp(counts.explained, useAssisted())
  return <>
    <span className="sr-only">{t(countKey(counts), counts)}</span>
    <span aria-hidden="true">{t(countKey(counts), { ...counts, explained: shown })}</span>
  </>
}

function Overview({ result, photos, t }) {
  const { ingredients, nutrition } = result
  const counts = countIngredients(ingredients?.data?.ingredients)
  const declared = declaredAllergens(result)
  const end = items(nutrition?.data?.printed_dates).find(item => isEndDate(item.kind))
  return <section className="panel overview">
    {photos?.length > 0 && <Gallery files={photos} />}
    <dl>
      <div><dt>{t('overviewIngredients')}</dt>
        <dd>{counts.total ? <ExplainedCount counts={counts} t={t} /> : t('notFound')}</dd></div>
      <div><dt>{t('overviewAllergens')}</dt>
        <dd>{declared.length ? declared.map(key => translated(t, key)).join(', ') : t('notFound')}</dd></div>
      <div><dt>{end ? t(`date_${end.kind}`) : t('overviewDate')}</dt>
        <dd>{end ? longDate(end.date) ?? t('notReadable') : t('notFound')}</dd></div>
    </dl>
  </section>
}

const sectionIcons = { allergenTitle: 'shield', ingredients: 'list', nutritionTitle: 'chart', consumed: 'gauge' }

function Section({ title, section, t, children }) {
  return <section className="panel analysis-section">
    <h3>{sectionIcons[title] && <Icon name={sectionIcons[title]} />}{t(title)}</h3>
    {section?.status !== 'complete' && <p className="analysis-section-status">{statusLabel(t, section?.status)}</p>}
    {children}
    <Warnings warnings={section?.data?.warnings} t={t} />
  </section>
}

function PrintedRows({ rows, warnings, t, daily = false }) {
  if (!rows.length) return null
  return <ul className="rows">{rows.map((row, index) => <li key={index}>
    <p><strong>{translated(t, row.nutrient ?? row.name)}</strong> · {printedAmount(row.amount, t)}{' '}
      <NumberChecks rows={[row]} warnings={warnings} t={t} /></p>
    {row.expected_dimension && row.amount?.dimension && row.expected_dimension !== row.amount.dimension
      && <p>{t('contradictory_package_unit')}</p>}
    {!daily && row.basis && <p>{translated(t, row.basis === 'unknown' ? 'unknownBasisColumn' : row.basis)}</p>}
    <details className="analysis-details">
      <summary>{t('evidence')}</summary>
      <p dir="auto">{row.original_name} {row.amount?.original_text}</p>
    </details>
  </li>)}</ul>
}

function Totals({ section, t, consumed = false }) {
  const data = section?.data
  return <Section title={consumed ? 'consumed' : 'packet'} section={section} t={t}>
    {consumed && data?.requested && <p>{t('amount')}{' · '}
      {quantity(data.requested.amount, data.requested.unit, t)}</p>}
    {items(data?.nutrients).length > 0 && <ul className="rows">
      {data.nutrients.map((row, index) => <li key={index}>
        <p><strong>{translated(t, row.nutrient)}</strong> · {totalAmount(row, t)}</p>
        {row.conflicted && <p>{t('conflict')}</p>}
        {items(row.sources).length > 0 && <details className="analysis-details">
          <summary>{t('formulas')}</summary>
          <ul>{row.sources.map((source, position) => <li key={position}>
            <p>{translated(t, source.basis)}</p>
            <p dir="auto">{source.original_name} {source.amount?.original_text}</p>
          </li>)}</ul>
          <ul>{items(row.calculations).map((calculation, position) => <li key={position}>
            <p lang="en">{calculation.formula}</p>
            <p>{t('factor')} · {calculation.multiplier}</p>
            {items(calculation.package_sources).map((source, idx) => (
              <p key={idx} dir="auto">{source.original_name} {source.amount?.original_text}</p>
            ))}
          </li>)}</ul>
        </details>}
      </li>)}
    </ul>}
  </Section>
}

// The exposure note is the same for every ingredient, so it appears once.
function exposureNote(nodes) {
  for (const node of items(nodes)) {
    const note = items(node.health?.findings).length ? node.health.exposure_note : exposureNote(node.children)
    if (note) return note
  }
  return null
}

// source replaces "the text you entered" when the text came from a product record.
// verdict comes from verdictFor. checkedDates and onCheckDate belong to PrintedDates.
// forYou is the personal allergy panel. The caller supplies it because it links to other screens.
export default function TextAnalysisResult({ result, heading, t, photos, comparison, forYou, source, verdict, checkedDates, onCheckDate, language = 'en' }) {
  const { allergens, ingredients, nutrition, whole_packet: packet, consumption } = result
  const statements = items(allergens?.data?.statements)
  const nodes = items(ingredients?.data?.ingredients)
  const rows = items(nutrition?.data?.values)
  const printed = rows.filter(row => row.kind === 'nutrient')
  const daily = rows.filter(row => row.kind === 'daily_value')
  const measures = items(nutrition?.data?.package_measures)
  const note = exposureNote(nodes)
  return <section className="analysis-result" aria-labelledby="analysis-result-heading">
    <h1 ref={heading} id="analysis-result-heading" tabIndex={-1}>{t('resultTitle')}</h1>
    {verdict && <Verdict answer={verdict} t={t} language={language} />}
    {source}
    {forYou}
    {!source && <p className="intro">{t('manual')} {t('resultHelp')}</p>}
    {comparison}
    <ChooseWisely printed={printed} packet={items(packet?.data?.nutrients)}
      per100={nutrition?.data?.per_100} warnings={nutrition?.data?.warnings} t={t} />
    <TooMuch packet={items(packet?.data?.nutrients)} consumed={consumption?.data?.nutrients} t={t} />
    <Overview result={result} photos={photos} t={t} />

    <Section title="allergenTitle" section={allergens} t={t}>
      <div className="allergen-grid">
        <div className="allergen-box allergen-declared">
          <h4><Icon name="alert" />{t('allergens')}</h4>
          {statements.length === 0 && <p>{t('declaredNone')}</p>}
          {statements.length > 0 && <ul className="rows">{statements.map((statement, index) => <li key={index}>
            <p><strong>{translated(t, statement.kind)}</strong>{' '}
              {items(statement.allergens).map(key => translated(t, key)).join(', ')}</p>
            {items(statement.alternative_groups).map((group, groupIndex) => <div key={groupIndex}>
              <p>{t('ambiguous_allergen_alternatives')}</p>
              <ul>
                {items(group.allergens).map(key => <li key={key}>{translated(t, key)}</li>)}
                {items(group.unresolved_terms).map((term, termIndex) =>
                  <li key={termIndex} dir="auto">{term || t('unknown')}</li>)}
              </ul>
            </div>)}
            <p dir="auto">{statement.original_text}</p>
          </li>)}</ul>}
        </div>
        <PossibleAllergens evidence={allergens?.data?.ingredient_evidence} t={t} />
      </div>
      <p><strong>{t('allergenNotice')}</strong></p>
    </Section>

    <PrintedDates key={result.original_text} dates={nutrition?.data?.printed_dates}
      warnings={nutrition?.data?.date_warnings} checked={checkedDates} onCheck={onCheckDate} t={t} />

    <Section title="ingredients" section={ingredients} t={t}>
      {nodes.length === 0 && <p>{t(items(ingredients?.data?.warnings).some(({ code }) => code === 'no_ingredient_list')
        ? 'no_ingredient_list' : 'noIngredients')}</p>}
      {nodes.length > 0 && <p>{t('tapIngredient')}</p>}
      <IngredientList nodes={nodes} t={t} language={language} />
      {countIngredients(nodes).recognised > 0 && <OpenFoodFactsCredit t={t} />}
      {note && <p className="analysis-note">{t('healthNotice')} {note}</p>}
      {ingredients?.data?.catalog_version && <p className="analysis-note">
        {t('catalogVersion')} {ingredients.data.catalog_version}. {t('catalogAliases')}</p>}
    </Section>

    <Section title="nutritionTitle" section={nutrition} t={t}>
      <NutritionTable printed={printed} packet={items(packet?.data?.nutrients)} printedAmount={printedAmount}
        warnings={nutrition?.data?.warnings} t={t} />
      {rows.length + measures.length > 0 && <details className="analysis-details">
        <summary>{t('nutrition')}</summary>
        <PrintedRows rows={printed} warnings={nutrition?.data?.warnings} t={t} />
        {daily.length > 0 && <><h4>{t('dailyValues')}</h4><PrintedRows rows={daily} t={t} daily /></>}
        {measures.length > 0 && <><h4>{t('packageMeasures')}</h4><PrintedRows rows={measures} t={t} /></>}
      </details>}
      {items(packet?.data?.nutrients).length + items(packet?.data?.warnings).length > 0 && <details className="analysis-details">
        <summary>{t('packetHow')}</summary>
        <Totals section={packet} t={t} />
      </details>}
    </Section>
    {consumption && <Totals section={consumption} t={t} consumed />}

    <section className="panel important">
      <h3><Icon name="info" />{t('importantTitle')}</h3>
      <p>{t('importantText')}</p>
      <Warnings warnings={result.warnings} t={t} />
      <details className="analysis-details">
        <summary>{t('fullText')}</summary>
        <p dir="auto">{result.original_text}</p>
      </details>
    </section>
  </section>
}
