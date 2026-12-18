import Icon from './Icon.jsx'
import { familiarAmount, nutritionTable, numberWarnings } from './labelFacts.js'

export function NumberChecks({ rows, warnings, t }) {
  return numberWarnings(rows, warnings).map(code => <span key={code} className="number-check">
    <Icon name="alert" />{t(code)}</span>)
}

export default function NutritionTable({ printed, packet, warnings, printedAmount, t }) {
  const table = nutritionTable(printed, packet)
  if (!table) return <p>{t('noNutrition')}</p>

  function cellText(cell, nutrient) {
    if (cell.total) {
      const shown = familiarAmount(nutrient, cell.total.value, cell.total.unit) ?? cell.total
      return `${shown.value} ${t(shown.unit, { defaultValue: shown.unit })}`
    }
    return cell.printed?.length ? cell.printed.map(amount => printedAmount(amount, t)).join(' / ') : null
  }

  const heading = column => ({ packet: 'packetColumn', unknown: 'unknownBasisColumn' })[column] ?? column

  return <>
    {table.columns.includes('unknown') && <p className="number-check"><Icon name="alert" />{t('checkBasis')}</p>}
    {/* Explicit roles keep this a table for screen readers when phones show each row as a block. */}
    <table className="nutrition" role="table" style={{ '--columns': table.columns.length }}>
      <thead role="rowgroup"><tr role="row">
        <th role="columnheader" scope="col">{t('nutrient')}</th>
        {table.columns.map(column => <th key={column} role="columnheader" scope="col">{t(heading(column))}</th>)}
      </tr></thead>
      <tbody role="rowgroup">{table.rows.map(row => <tr key={row.nutrient} role="row">
        <th role="rowheader" scope="row">{t(row.nutrient, { defaultValue: row.nutrient })}
          <NumberChecks rows={printed.filter(item => item.nutrient === row.nutrient)} warnings={warnings} t={t} /></th>
        {row.cells.map((cell, index) => {
          const text = cellText(cell, row.nutrient)
          return <td key={index} role="cell" className={text ? undefined : 'missing'}>{text ?? t('notPrinted')}</td>
        })}
      </tr>)}</tbody>
    </table>
    {table.columns.includes('packet') && <p className="analysis-note">{t('packetNote')}</p>}
  </>
}
