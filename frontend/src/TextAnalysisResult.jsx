import { useId } from 'react'
import { safeEvidenceUrl } from './textAnalysis.js'

const items = value => Array.isArray(value) ? value : []
const translated = (t, key) => t(key || 'unknown', { defaultValue: t('unknown') })
const unitLabel = (t, unit) => unit ? t(unit, { defaultValue: unit }) : ''
const statusLabel = (t, status) => translated(t, status === 'unavailable' ? 'unavailableStatus' : status)
const quantity = (value, unit, t) => typeof value === 'string'
  ? [value, unitLabel(t, unit)].filter(Boolean).join(' ') : t('unknown')

function printedAmount(amount, t) {
  if (amount?.status === 'trace') return t('trace')
  if (amount?.status !== 'number' || typeof amount.original_value !== 'string') return t('unknown')
  return [amount.qualifier, amount.original_value, amount.original_unit].filter(Boolean).join(' ')
}

function totalAmount(row, t) {
  if (row.status === 'value') return quantity(row.value, row.unit, t)
  if (row.status !== 'bounded') return t('unknown')
  const { lower, upper } = row
  const parts = []
  if (lower) parts.push(`${lower.inclusive ? '≥' : '>'} ${quantity(lower.value, row.unit, t)}`)
  if (upper) parts.push(`${upper.inclusive ? '≤' : '<'} ${quantity(upper.value, row.unit, t)}`)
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

function IngredientTree({ nodes, t }) {
  if (!items(nodes).length) return null
  return <ol className="analysis-tree">{nodes.map((node, index) => {
    const original = node.ingredient ?? node
    const candidates = items(node.candidates)
    const codes = items(original.additive_codes)
    return <li key={index}>
      <p><strong dir="auto">{original.name || original.original_text}</strong> · {statusLabel(t, node.status || 'unknown')}</p>
      {node.status === 'confirmed' && candidates[0] && <p lang="en">{candidates[0].canonical_name}</p>}
      {codes.length > 0 && <p>{codes.map(code => code.original_text).join(', ')}</p>}
      {items(original.percentages).length > 0 && <p>{original.percentages.map(value => value + '%').join(', ')}</p>}
      {candidates.length > 0 && <details className="analysis-details">
        <summary>{t(node.status === 'confirmed' ? 'evidence' : 'candidates')}</summary>
        <ul>{candidates.map(record => <li key={record.id}>
          {node.status !== 'confirmed' && <strong lang="en">{record.canonical_name}</strong>}
          {items(record.functional_categories).length > 0 &&
            <p>{record.functional_categories.map(key => translated(t, key)).join(', ')}</p>}
          <References sources={record.sources} t={t} />
        </li>)}</ul>
      </details>}
      <details className="analysis-details">
        <summary>{t('label')}</summary>
        <p dir="auto">{original.original_text}</p>
      </details>
      <IngredientTree nodes={node.children} t={t} />
    </li>
  })}</ol>
}

function Section({ title, section, t, children }) {
  return <section className="panel analysis-section">
    <h3>{t(title)}</h3>
    <p className="analysis-section-status">{statusLabel(t, section?.status)}</p>
    {children}
    <Warnings warnings={section?.data?.warnings} t={t} />
  </section>
}

function PrintedRows({ rows, t, daily = false }) {
  if (!rows.length) return null
  return <ul className="analysis-rows">{rows.map((row, index) => <li key={index}>
    <p><strong>{translated(t, row.nutrient ?? row.name)}</strong> · {printedAmount(row.amount, t)}</p>
    {row.expected_dimension && row.amount?.dimension && row.expected_dimension !== row.amount.dimension
      && <p>{t('contradictory_package_unit')}</p>}
    {!daily && row.basis && <p>{translated(t, row.basis)}</p>}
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
    {items(data?.nutrients).length > 0 && <ul className="analysis-rows">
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

export default function TextAnalysisResult({ result, heading, t }) {
  const { allergens, ingredients, nutrition, whole_packet: packet, consumption } = result
  const rows = items(nutrition?.data?.values)
  const daily = rows.filter(row => row.kind === 'daily_value')
  const measures = items(nutrition?.data?.package_measures)
  const headingId = useId()
  return <section className="analysis-result" aria-labelledby={headingId}>
    <h2 ref={heading} id={headingId} tabIndex={-1}>{t('result')}</h2>
    <p>{result.source === 'manual' && t('manual')} {statusLabel(t, result.status)}</p>
    <Warnings warnings={result.warnings} t={t} />
    <Section title="allergens" section={allergens} t={t}>
      <p>{t('allergenNotice')}</p>
      {items(allergens?.data?.statements).length > 0 && <ul className="analysis-rows">
        {allergens.data.statements.map((statement, index) => <li key={index}>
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
        </li>)}
      </ul>}
    </Section>
    <Totals section={packet} t={t} />
    {consumption && <Totals section={consumption} t={t} consumed />}
    <Section title="nutrition" section={nutrition} t={t}>
      <PrintedRows rows={rows.filter(row => row.kind === 'nutrient')} t={t} />
      {daily.length > 0 && <details className="analysis-details">
        <summary>{t('dailyValues')}</summary>
        <PrintedRows rows={daily} t={t} daily />
      </details>}
      {measures.length > 0 && <details className="analysis-details">
        <summary>{t('packageMeasures')}</summary>
        <PrintedRows rows={measures} t={t} />
      </details>}
    </Section>
    <Section title="ingredients" section={ingredients} t={t}>
      {ingredients?.data?.catalog_version && <p>{t('catalogVersion')} · {ingredients.data.catalog_version}</p>}
      {ingredients?.data?.catalog_version && <p>{t('catalogAliases')}</p>}
      <IngredientTree nodes={ingredients?.data?.ingredients} t={t} />
    </Section>
  </section>
}
