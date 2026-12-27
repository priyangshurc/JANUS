import { useState } from 'react'
import { keys, labels, money, number, type Metric } from './data'
import { palette, type Study } from './lab'
import { preferredDirection, rankTrials, type Direction } from './trials'
import './trials.css'

function value(metric: Metric, n: number, delta = false) {
  const rounded = Number(n.toFixed(3))
  const sign = delta && rounded > 0 ? '+' : ''
  const digits = rounded === Number(rounded.toFixed(2)) ? 2 : 3
  if (['savings', 'income', 'revenue', 'balance', 'spending'].includes(metric))
    return sign + money(rounded, digits)
  return sign + number(rounded, digits) + (metric === 'unemployment' ? (delta ? ' pp' : '%') : '')
}

export function TrialAnalysis({ study, metric }: { study: Study; metric: Metric }) {
  const [choice, choose] = useState<Metric>()
  const [order, setOrder] = useState<Direction>()
  const [raw, setRaw] = useState('')
  const objective = choice ?? metric
  const direction = order ?? preferredDirection(objective)
  const cap = raw.trim() ? Number(raw) : undefined
  const invalid =
    cap !== undefined && (!Number.isFinite(cap) || cap < 0 || !/^\d+(?:\.\d{0,2})?$/.test(raw.trim()))
  const rows = invalid ? [] : rankTrials(study, objective, direction, cap)
  const leaders = rows.filter((r) => r.rank === 1).map((r) => r.arm)
  const n = study.settings.repeats
  return (
    <section className="trials" aria-label="Policy ranking">
      <h3>Policy ranking</h3>
      <p>
        Rank the three original policies by their mean on day {30 + study.settings.duration}. Each seed
        must meet the spending cap on that day.
      </p>
      <div className="trialControls">
        <label>
          Policy objective
          <select
            aria-label="Policy objective"
            value={objective}
            onChange={(e) => {
              choose(e.target.value as Metric)
              setOrder(undefined)
            }}
          >
            {keys.map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Direction
          <select
            aria-label="Direction"
            value={direction}
            onChange={(e) => setOrder(e.target.value as Direction)}
          >
            <option value="min">Minimize</option>
            <option value="max">Maximize</option>
          </select>
        </label>
        <label>
          Daily spending cap ($)
          <input
            aria-label="Daily spending cap ($)"
            inputMode="decimal"
            placeholder="No limit"
            aria-invalid={invalid}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
          />
        </label>
      </div>
      <div role="status" className={leaders.length ? 'trialLead' : 'warning'}>
        {invalid
          ? 'Enter a nonnegative dollar amount with up to two decimals.'
          : !leaders.length
            ? 'No tested policy meets this cap.'
            : (leaders.length > 1 ? 'Tied for first · ' : 'First among tested policies · ') +
              leaders.join(' and ')}
      </div>
      {!!rows.length && (
        <>
          <div className="trialGrid trialHead" aria-hidden="true">
            <span>Policy</span>
            <span>Mean and range</span>
            <span>Δ vs baseline</span>
            <span>Standard error</span>
            <span>Highest spending</span>
          </div>
          {rows.map((r) => (
            <div className="trialGrid trialRow" key={r.arm}>
              <strong style={{ color: palette[r.index] }}>
                {r.rank && '#' + r.rank + ' · '}
                {r.arm}
                {!r.eligible && <em className="warning">Over cap</em>}
              </strong>
              <span>
                <em>Mean and range</em>
                {value(objective, r.mean)}
                <code>
                  {value(objective, r.min)} – {value(objective, r.max)}
                </code>
              </span>
              <span>
                <em>Δ vs baseline</em>
                {r.index ? value(objective, r.difference, true) : 'Reference'}
              </span>
              <span>
                <em>Standard error</em>
                {r.index && r.se !== null ? value(objective, r.se).replace('%', ' pp') : '—'}
              </span>
              <span>
                <em>Highest spending</em>
                {money(r.peak, 2)}
              </span>
            </div>
          ))}
          <p>
            Δ averages each policy’s difference from the same seed’s baseline.{' '}
            {objective === 'unemployment' && 'Changes are in percentage points (pp). '}
            {n === 1
              ? 'Run at least two seeds to estimate uncertainty.'
              : 'Standard error reflects variation in paired differences across ' +
                n +
                ' seeds. It assumes independent seeds.'}
          </p>
          <details>
            <summary>Paired results by seed</summary>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Seed</th>
                    {rows
                      .filter((r) => r.index)
                      .map((r) => (
                        <th key={r.arm}>{r.arm} · Δ</th>
                      ))}
                  </tr>
                </thead>
                <tbody>
                  {rows[0].pairs.map(({ seed }, i) => (
                    <tr key={seed}>
                      <td>{seed}</td>
                      {rows
                        .filter((r) => r.index)
                        .map((r) => (
                          <td key={r.arm}>{value(objective, r.pairs[i].delta, true)}</td>
                        ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  )
}
