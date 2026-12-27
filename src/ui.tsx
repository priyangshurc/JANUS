import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X, type LucideIcon } from 'lucide-react'
import type { Branch, Job, Lab } from './lab'
import type { City, Layer, Quality, World } from './model'
import { fmt, labels, keys, type Metric } from './data'

export type Page =
  | 'city'
  | 'worlds'
  | 'new'
  | 'commands'
  | 'settings'
  | 'analytics'
  | 'people'
  | 'buildings'
  | 'policy'
  | 'branch'
  | 'compare'
  | 'events'
  | 'lab'
  | 'report'
  | 'edit'
  | 'about'
export type Prefs = { quality: Quality; motion: boolean; sound: number; labels: boolean; night: boolean }
export type UI = {
  overlay: ReactNode
  lab: Lab
  b: Branch
  w: World
  page: Page
  open: (p: Page) => void
  citizen: number
  person: (id: number) => void
  building: number
  place: (id: number, focus?: boolean) => void
  run: (job: Job, next?: Page) => void
  notify: (s: string) => void
  save: () => void
  prefs: Prefs
  setPrefs: (p: Prefs) => void
  layer: Layer
  setLayer: (l: Layer) => void
  city: City | null
  focusDay: number
  metric: Metric
  setMetric: (m: Metric) => void
  event: number
  setEvent: (id: number) => void
  search: string
  setSearch: (s: string) => void
  show: () => void
  stats: { fps: number; calls: number; renderer: string }
  isBusy: boolean
}
export function Icon({
  icon: Icon,
  label,
  action,
  active = false,
  cls = '',
  size = 18,
}: {
  icon: LucideIcon
  label: string
  action: () => void
  active?: boolean
  cls?: string
  size?: number
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={'icon ' + cls + (active ? ' active' : '')}
      onClick={action}
    >
      <Icon size={size} />
    </button>
  )
}
export function Dialog({
  title,
  sub,
  close,
  children,
  overlay,
  wide = false,
}: {
  overlay: ReactNode
  title: string
  sub: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <div className="sheet">
        <header className="dialogHead">
          <div>
            <small>{sub}</small>
            <h2>{title}</h2>
          </div>
          <Icon icon={X} label="Close" action={close} />
        </header>
        <div className="body">{children}</div>
      </div>
      {overlay}
    </dialog>
  )
}
export function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl>
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}
export function Spark({ values, color }: { values: number[]; color: string }) {
  const lo = Math.min(...values),
    span = Math.max(...values) - lo
  const d = values
    .map(
      (n, i) =>
        (i ? 'L' : 'M') +
        ((i / Math.max(1, values.length - 1)) * 90).toFixed(2) +
        ' ' +
        (span ? 26 - ((n - lo) / span) * 22 : 16).toFixed(2),
    )
    .join(' ')
  return (
    <svg aria-hidden="true" viewBox="0 0 90 32" className="spark" style={{ color }}>
      <path fill="currentColor" opacity=".08" d={d + ' L90 32H0Z'} />
      <path fill="none" d={d} strokeWidth="1.6" strokeLinejoin="round" stroke="currentColor" />
    </svg>
  )
}
export function Chart({
  bs,
  metric,
  setMetric,
}: {
  bs: Branch[]
  metric: Metric
  setMetric: (k: Metric) => void
}) {
  const [hover, setHover] = useState<number | null>(null)
  const values = bs.flatMap((b) => b.world.history.map((m) => m[metric]))
  const lo = Math.min(...values),
    hi = Math.max(...values),
    span = hi - lo || 1
  const last = Math.max(...bs.map((b) => b.world.day)),
    day = Math.min(last, hover ?? last)
  const x = (d: number) => (d / (last || 1)) * 800
  return (
    <section className="chart">
      <div className="row">
        <select
          aria-label="Chart metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value as Metric)}
        >
          {keys.map((k) => (
            <option key={k} value={k}>
              {labels[k]}
            </option>
          ))}
        </select>
        <code>Day {day}</code>
      </div>
      <div className="chartGrid">
        <div>
          <code>{fmt(metric, hi)}</code>
          <code>{fmt(metric, lo)}</code>
        </div>
        <svg
          viewBox="0 0 800 154"
          preserveAspectRatio="none"
          onPointerLeave={() => setHover(null)}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setHover(Math.round(((e.clientX - r.left) / r.width) * last))
          }}
        >
          {[5, 41, 77, 113, 149].map((y) => (
            <path key={y} d={'M0 ' + y + 'H800'} stroke="#293643" strokeDasharray="4 4" />
          ))}
          {bs.map((b) => (
            <polyline
              key={b.id}
              stroke={b.color}
              strokeWidth="2.3"
              fill="none"
              points={b.world.history
                .map(
                  (m) => x(m.day).toFixed(1) + ',' + (149 - (144 * (m[metric] - lo)) / span).toFixed(2),
                )
                .join(' ')}
            />
          ))}
          {bs.flatMap((b) =>
            b.world.changes.map((c, i) => (
              <path
                key={b.id + '-' + i}
                d={'M' + x(c.day) + ' 0v154'}
                stroke={b.color}
                opacity=".5"
                strokeDasharray="4 3"
              />
            )),
          )}
          <path d={'M' + x(day) + ' 0v154'} stroke="#fff" opacity=".6" />
        </svg>
      </div>
      <input
        type="range"
        aria-label="Inspect chart day"
        value={day}
        min={0}
        max={last}
        onChange={(e) => setHover(+e.target.value)}
      />
      <div className="legend">
        {bs.map((b) => (
          <span style={{ color: b.color }} key={b.id}>
            {b.name} <b>{b.world.history[day] ? fmt(metric, b.world.history[day][metric]) : '—'}</b>
          </span>
        ))}
      </div>
    </section>
  )
}
