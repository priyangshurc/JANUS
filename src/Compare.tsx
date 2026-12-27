import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Download,
  FileText,
  GitBranch,
  UserRound,
  Trash2,
  PenLine,
  Printer,
  ChartNoAxesCombined,
} from 'lucide-react'
import { dna, end, presets } from './lab'
import {
  affected,
  csv,
  describe,
  divergence,
  fmt,
  keys,
  labels,
  letter,
  money,
  number,
  pct,
  report,
  saveText,
  type Metric,
} from './data'
import { TrialAnalysis } from './TrialAnalysis'
import { Chart, Icon, Rows, type UI } from './ui'

export function ExportBar({ ui }: { ui: UI }) {
  const { lab, citizen } = ui
  return (
    <div className="actions noPrint">
      <button onClick={() => saveText('report.md', report(lab, citizen), 'text/markdown')}>
        <Download />
        Report
      </button>
      <button onClick={() => saveText('results.csv', csv(lab), 'text/csv')}>
        <Download />
        CSV
      </button>
      <button
        onClick={() => saveText('world.json', JSON.stringify(dna(lab), null, 2), 'application/json')}
      >
        <Download />
        World DNA
      </button>
      {ui.page === 'report' ? (
        <button onClick={() => window.print()}>
          <Printer />
          Print
        </button>
      ) : (
        <button onClick={() => ui.open('report')}>
          <FileText />
          Research report
        </button>
      )}
    </div>
  )
}
function Endpoints({ ui }: { ui: UI }) {
  const { lab, metric } = ui,
    bs = lab.branches,
    base = end(bs[0].world)
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th>Endpoint</th>
            {bs.map((b) => (
              <th key={b.id} style={{ color: b.color }}>
                {b.name} · D{b.world.day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[metric, ...keys.filter((k) => k !== metric)].map((k) => (
            <tr key={k}>
              <td>{labels[k]}</td>
              {bs.map((b, i) => {
                const n = end(b.world)[k],
                  d = n - base[k]
                return (
                  <td key={b.id}>
                    {fmt(k, n)}
                    {i > 0 && (
                      <em>
                        Δ {d > 0 ? '+' : ''}
                        {number(d, 2)} {base[k] !== 0 && ' / ' + pct((100 * d) / Math.abs(base[k]))}
                      </em>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function Compare({ ui }: { ui: UI }) {
  const { lab, b, metric, setMetric, open, run, citizen: cid } = ui
  const bs = lab.branches,
    base = bs[0],
    study = lab.study
  const ranked = useMemo(() => affected(bs), [bs])
  const print = ui.page === 'report',
    aligned = bs.every((x) => x.world.day === base.world.day)
  const start = bs[0].world.config
  return (
    <>
      {print ? (
        <>
          <h3>
            {start.name} · Seed {start.seed} · {number(start.population)} residents
          </h3>
          <p>
            JANUS / 1 · {start.preset} city. Daily household decisions, fortnightly staffing reviews and
            capacity-limited transport. Results describe a synthetic economy with external trade,
            simplified roads and one adult per household. They are uncalibrated and unsuitable for
            forecasting.
          </p>
        </>
      ) : (
        <div className="actions">
          <button className="purple" onClick={() => open('branch')}>
            <GitBranch />
            Branch
          </button>
          <button onClick={() => run({ type: 'advance', days: 0, sync: true })}>Align dates</button>
          <button onClick={() => run({ type: 'advance', days: 30, sync: true })}>
            Advance all 30 days
          </button>
          <button onClick={() => open('lab')}>
            Experiment Lab
            <ArrowRight />
          </button>
        </div>
      )}
      <div className="tree">
        {bs.map((x) => (
          <div
            key={x.id}
            className={'arm ' + (x === b ? 'chosen' : '')}
            style={{ '--arm': x.color } as React.CSSProperties}
          >
            <button onClick={() => run({ type: 'switch', id: x.id })} aria-label={'Select ' + x.name}>
              <b>{letter(x.id)}</b>
              <span>
                <strong>{x.name}</strong>
                <em>
                  {x.parent == null ? 'Origin' : 'From ' + letter(x.parent) + ' · Day ' + x.fork} → Day{' '}
                  {x.world.day}
                </em>
              </span>
              <span className="policySummary">
                {x.world.changes
                  .slice(-2)
                  .map((c) => 'D' + c.day + ' ' + describe(c.patch))
                  .join(' · ') || 'Default policy'}
              </span>
            </button>
            {x === b && !print && (
              <Icon icon={PenLine} label="Edit universe" action={() => open('edit')} />
            )}
            {!print && bs.length > 1 && !bs.some((z) => z.parent === x.id) && (
              <Icon
                icon={Trash2}
                label={'Delete ' + x.name}
                action={() => {
                  if (confirm('Delete ' + x.name + ' and its unsaved history?'))
                    run({ type: 'delete', id: x.id })
                }}
              />
            )}
          </div>
        ))}
      </div>
      {bs.length === 1 && (
        <p>Fork this universe or run a controlled experiment to compare alternate futures.</p>
      )}
      {!aligned && (
        <p className="warning">
          Dates differ. Align dates before attributing differences to policy. Alignment advances earlier
          universes.
        </p>
      )}
      <Chart bs={bs} metric={metric} setMetric={setMetric} />
      {bs.length > 1 && (
        <>
          <h3>First divergence</h3>
          {bs.slice(1).map((x) => {
            const d = divergence(base, x)
            return (
              <p key={x.id}>
                <b style={{ color: x.color }}>{x.name}</b> ·{' '}
                {d
                  ? 'First unequal daily metrics on day ' +
                    d.day +
                    '. ' +
                    labels[d.metric] +
                    ' moved from ' +
                    fmt(d.metric, base.world.history[d.day][d.metric]) +
                    ' in ' +
                    base.name +
                    ' to ' +
                    fmt(d.metric, x.world.history[d.day][d.metric]) +
                    '.'
                  : 'No measured difference over shared dates.'}
              </p>
            )
          })}
          <div className="row">
            <h3>Same person, different life</h3>
            <button onClick={() => ui.person(cid)}>
              <UserRound />
              Citizen #{cid}
            </button>
          </div>
          <div className="cards">
            {bs.map((x) => {
              const c = x.world.citizens[cid],
                buildings = x.world.buildings
              return (
                <article key={x.id}>
                  <small style={{ color: x.color }}>{x.name}</small>
                  <h3>{c.name}</h3>
                  <Rows
                    rows={[
                      [c.mode, c.commute + ' min'],
                      ['Savings', money(c.savings, 2)],
                      ['Income', money(c.income, 2)],
                      ['Happiness', c.happiness],
                      ['Residence', buildings[c.home].name],
                      ['Job', c.work == null ? 'Unemployed' : buildings[c.work].name],
                    ]}
                  />
                  <p>{c.story.at(-1)?.text}</p>
                </article>
              )
            })}
          </div>
          <h3>Most affected</h3>
          <p>
            {!aligned
              ? 'Align dates to rank individual differences.'
              : ranked.length
                ? 'Largest range in savings across current endpoints, including overdrafts.'
                : 'All residents have matching savings across these universes.'}
          </p>
          <div className="actions">
            {ranked.slice(0, 4).map((c) => (
              <button key={c.id} onClick={() => ui.person(c.id)}>
                {c.name} · {money(c.gap, 2)}
              </button>
            ))}
          </div>
        </>
      )}
      <h3>Endpoint comparison</h3>
      <p>
        Δ is the absolute change from {base.name}, followed by the change relative to its absolute value
        when nonzero. Rates are in percentage points.
      </p>
      <Endpoints ui={ui} />
      {study && (
        <>
          <h3>Original trials · {presets[study.settings.preset].name}</h3>
          <p>
            Day 30 + {study.settings.duration} days · {study.settings.repeats} seed(s). Endpoints below
            stay fixed when you edit these timelines. The chart and citizen panels show the first seed.
          </p>
          <div className="cards">
            {[0, 1, 2].map((i) => {
              const rows = study.rows.filter((_, j) => j % 3 === i)
              const values = rows.map((r) => r.metrics[metric])
              const mean = values.reduce((s, n) => s + n, 0) / values.length
              return (
                <article key={i}>
                  <strong>{rows[0].arm}</strong>
                  <p>{labels[metric]} · mean</p>
                  <h3>{fmt(metric, mean)}</h3>
                  <p>
                    Range {fmt(metric, Math.min(...values))} – {fmt(metric, Math.max(...values))}
                  </p>
                </article>
              )
            })}
          </div>
          <TrialAnalysis study={study} metric={metric} />
        </>
      )}
      {print &&
        bs.map((x) => (
          <div key={x.id}>
            <h3>{x.name} · Decision log</h3>
            {x.world.changes.map((c, i) => (
              <p key={i}>
                Day {c.day} · {describe(c.patch)}
              </p>
            ))}
            {x.world.events.slice(-3).map((e) => (
              <p key={e.id}>
                D{e.day} · {e.title} — {e.detail}
              </p>
            ))}
          </div>
        ))}
      <ExportBar ui={ui} />
    </>
  )
}

export function Analytics({ ui }: { ui: UI }) {
  const { b, w, metric, setMetric } = ui,
    m = end(w)
  const prev = w.history[Math.max(0, w.day - 30)]
  const dist = [...new Set(w.buildings.map((x) => x.district))]
  const [hist, choose] = useState<'income' | 'savings'>('income')
  const values = w.citizens.map((c) => c[hist]).sort((a, b) => a - b),
    min = values[0],
    max = values.at(-1)!
  const bins: number[] = Array(10).fill(0)
  for (const v of values) bins[Math.min(9, Math.floor((10 * (v - min)) / (max - min || 1)))]++
  const incomes = w.citizens.map((c) => c.income).sort((a, b) => a - b)
  const total = incomes.reduce((s, n) => s + n, 0)
  let accum = 0
  const curve = incomes.map((v, i) => {
    accum += v
    return ((i + 1) * 300) / incomes.length + ',' + (110 - (accum * 108) / (total || 1))
  })
  const modes: Metric[] = ['car', 'transit', 'walk', 'home']
  return (
    <>
      <Chart bs={[b]} metric={metric} setMetric={setMetric} />
      <p>
        Day {prev.day} to {m.day} · {labels[metric]} changed from {fmt(metric, prev[metric])} to{' '}
        {fmt(metric, m[metric])}.
      </p>
      <div className="cards">
        <article>
          <h3>Travel choices</h3>
          {modes.map((k) => (
            <div className="bar" key={k}>
              {labels[k]}
              <meter max={w.citizens.length} value={m[k]} />
              {pct((m[k] * 100) / w.citizens.length)}
            </div>
          ))}
          <button
            onClick={() => {
              ui.setLayer('traffic')
              ui.open('city')
            }}
          >
            Traffic heatmap
          </button>
        </article>
        <article>
          <select
            aria-label="Distribution"
            value={hist}
            onChange={(e) => choose(e.target.value as typeof hist)}
          >
            <option value="income">Income distribution</option>
            <option value="savings">Savings distribution</option>
          </select>
          <div className="hist">
            {bins.map((n, i) => (
              <div
                key={i}
                style={{ height: (n / Math.max(...bins)) * 100 + '%' }}
                title={n + ' households · bin ' + (i + 1)}
              />
            ))}
          </div>
          <div className="row">
            <code>{money(min)}</code>
            <code>{money(max)}</code>
          </div>
        </article>
        <article>
          <h3>Income Lorenz curve</h3>
          <svg viewBox="0 0 302 114">
            <path d="M0 110L300 2" stroke="#56718f" strokeDasharray="4 3" />
            <polyline
              points={'0,110 ' + curve.join(' ')}
              fill="none"
              stroke="var(--cyan)"
              strokeWidth="2"
            />
          </svg>
          <p>Cumulative gross pay by resident, lowest first. Dashed line shows equality.</p>
        </article>
      </div>
      <div className="chronicle">
        <small>
          Daily Chronicle · {w.config.name} / Day {m.day}
        </small>
        <h3>
          {number(m.transit)} residents ride transit as {number(m.car)} drive
        </h3>
        <p>
          {w.day ? (
            <>
              Compared with day {prev.day}, daily travel emissions{' '}
              {m.emissions === prev.emissions
                ? 'were unchanged'
                : (m.emissions > prev.emissions ? 'rose' : 'fell') +
                  ' by ' +
                  number(Math.abs(m.emissions - prev.emissions), 2) +
                  ' kg'}
              .{' '}
            </>
          ) : null}
          The treasury spent {money(m.spending, 2)} today. Households ended the day with{' '}
          {money(m.savings, 2)} in savings on average.
        </p>
        {w.events
          .slice(-2)
          .reverse()
          .map((e) => (
            <button
              key={e.id}
              className="entry"
              onClick={() => {
                ui.open('events')
                ui.setEvent(e.id)
              }}
            >
              <code>D{e.day}</code>
              {e.title}
              <ArrowRight />
            </button>
          ))}
      </div>
      <h3>Districts</h3>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>District</th>
              <th>Residents</th>
              <th>Jobs</th>
              <th>Revenue</th>
              <th>Mean savings</th>
            </tr>
          </thead>
          <tbody>
            {dist.map((d) => {
              const bs = w.buildings.filter((b) => b.district === d),
                cs = w.citizens.filter((c) => w.buildings[c.home].district === d)
              return (
                <tr key={d}>
                  <td>{d}</td>
                  <td>{cs.length}</td>
                  <td>
                    {bs.filter((b) => b.type !== 'Residential').reduce((n, x) => n + x.occupants, 0)}
                  </td>
                  <td>{money(bs.reduce((n, x) => n + x.revenue, 0))}</td>
                  <td>{cs.length ? money(cs.reduce((n, x) => n + x.savings, 0) / cs.length) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="actions">
        <button onClick={() => ui.open('compare')}>
          <ChartNoAxesCombined />
          Compare universes
        </button>
      </div>
      <ExportBar ui={ui} />
    </>
  )
}
