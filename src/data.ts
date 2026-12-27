import type { Branch, Lab } from './lab'
import { dna, end, MODEL, presets } from './lab'
import type { Metrics, Policy } from './model'
export type Metric = Exclude<keyof Metrics, 'day'>
export const labels: Record<Metric, string> = {
  savings: 'Mean savings',
  revenue: 'Daily business revenue',
  unemployment: 'Unemployment',
  spending: 'Public spending',
  income: 'Daily gross income',
  balance: 'Treasury balance',
  wellbeing: 'Wellbeing',
  commute: 'Commute (min)',
  emissions: 'Travel emissions (kg)',
  car: 'Car',
  transit: 'Transit',
  walk: 'Walk',
  home: 'At home',
}
export const keys = Object.keys(labels) as Metric[]
export const number = (n: number, digits = 0) =>
  n.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits })
export const money = (n: number, p = 0) => (n < 0 ? '−' : '') + '$' + number(Math.abs(n), p)
export const pct = (n: number) => number(n, 2) + '%'
export function fmt(k: Metric, n: number) {
  if (k === 'unemployment') return pct(n)
  if (['savings', 'income', 'spending', 'balance', 'revenue'].includes(k))
    return money(n, k === 'income' || k === 'savings' ? 2 : 0)
  return number(n, ['car', 'transit', 'walk', 'home'].includes(k) ? 0 : 1)
}
export const date = (day: number) =>
  new Date(Date.UTC(2035, 0, 1 + day)).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
export const letter = (id: number) =>
  String.fromCharCode(65 + (id % 26)) + (id >= 26 ? String(Math.floor(id / 26) + 1) : '')
export const policies: Record<keyof Policy, [string, string, string, number]> = {
  fuel: ['Fuel price', '$/L', 'Changes driving and delivery costs.', 0.1],
  fare: ['Transit fare', '$/day', 'Zero removes rider charges. The treasury funds the subsidy.', 0.5],
  tax: ['Income tax', 'fraction', 'Shifts pay from workers to the treasury.', 0.01],
  ubi: ['Basic income', '$/day', 'Transfers public funds to every household.', 1],
  rent: ['Housing cost', '×', 'Scales the rent due from households.', 0.1],
  capacity: ['Transit capacity', '×', 'Changes the number of available seats.', 0.1],
  remote: ['Remote work', 'fraction', 'Allows eligible workers to avoid travel.', 0.05],
}
export const policyKeys = Object.keys(policies) as (keyof Policy)[]
export const describe = (patch: Partial<Policy>) =>
  policyKeys
    .filter((k) => k in patch)
    .map((k) => policies[k][0] + ' ' + patch[k] + ' ' + policies[k][1])
    .join(', ')
export function affected(bs: Branch[]) {
  if (bs.length < 2 || !bs.every((b) => b.world.day === bs[0].world.day)) return []
  return bs[0].world.citizens
    .map((c, id) => {
      const values = bs.map((b) => b.world.citizens[id].savings)
      return { id, name: c.name, gap: Math.max(...values) - Math.min(...values) }
    })
    .filter((c) => c.gap > 0)
    .sort((a, b) => b.gap - a.gap)
}
export function divergence(a: Branch, b: Branch) {
  for (let i = 0; i <= Math.min(a.world.day, b.world.day); i++) {
    const metric = keys.find((k) => a.world.history[i][k] !== b.world.history[i][k])
    if (metric) return { day: i, metric }
  }
}
export function saveText(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'JANUS-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
export function csv(lab: Lab) {
  const rows = [['series', 'seed', 'universe', 'day', ...keys].join(',')]
  function line(type: string, seed: number, name: string, m: Metrics) {
    const clean = name.replace(/^\s*[=+@-]/, "'$&").replaceAll('"', '""')
    rows.push([type, seed, '"' + clean + '"', m.day, ...keys.map((k) => m[k])].join(','))
  }
  for (const b of lab.branches)
    for (const m of b.world.history)
      line('history', b.world.config.seed, letter(b.id) + ' · ' + b.name, m)
  lab.study?.rows.forEach((r) => line('trial', r.seed, r.arm, r.metrics))
  return rows.join('\r\n')
}
export function report(lab: Lab, cid: number) {
  const bs = lab.branches,
    base = end(bs[0].world),
    config = bs[0].world.config
  const safe = (s: string) => s.replace(/[<>|\r\n]/g, ' ')
  return [
    '# JANUS  /  ' + safe(config.name),
    MODEL +
      ' · ' +
      config.preset +
      ' · Seed ' +
      config.seed +
      ' · ' +
      config.population +
      ' one-person households',
    'Experimental, synthetic outcomes. Daily steps, stylized travel and open cash flows. No empirical calibration. This is not a forecast.',
    '## Outcomes at each timeline endpoint',
    'Metric | ' +
      bs.map((b) => letter(b.id) + ' · ' + safe(b.name) + ' (day ' + b.world.day + ')').join(' | '),
    '---|' + bs.map(() => '---:').join('|'),
    ...keys.map(
      (k) =>
        labels[k] +
        ' | ' +
        bs
          .map((b, i) => {
            const n = end(b.world)[k],
              d = n - base[k]
            return (
              fmt(k, n) +
              (i
                ? ' (Δ ' +
                  number(d, 2) +
                  (base[k] !== 0 ? ', ' + pct((100 * d) / Math.abs(base[k])) : '') +
                  ')'
                : '')
            )
          })
          .join(' | '),
    ),
    'Deltas use the first column. Unemployment changes are in percentage points. Relative differences use the absolute baseline as denominator. Compare equal days to isolate timing.',
    ...bs.flatMap((b) => {
      const w = b.world,
        c = w.citizens[cid]
      return [
        '## ' +
          letter(b.id) +
          ' · ' +
          safe(b.name) +
          ' · ' +
          (b.parent == null ? 'Origin' : 'Forked from ' + letter(b.parent) + ' at day ' + b.fork),
        ...(b.plans ?? []).map(
          (p) =>
            'Scheduled on day ' +
            p.created +
            ' for day ' +
            (p.begin + 1) +
            (p.end ? ' through ' + p.end : ' onward') +
            ' · ' +
            describe(p.patch),
        ),
        w.changes.length ? 'Changes from defaults' : 'Default policies throughout',
        ...w.changes.map((x) => '- Day ' + x.day + ' • ' + describe(x.patch)),
        'Citizen ' +
          cid +
          ' · ' +
          c.name +
          ' · ' +
          c.mode +
          ' · ' +
          money(c.savings, 2) +
          ' savings · ' +
          (c.work == null ? 'Unemployed' : w.buildings[c.work].name),
        'Recent recorded events',
        ...w.events
          .slice(-4)
          .map((e) => '- Day ' + e.day + ' • ' + safe(e.title) + ' — ' + safe(e.detail)),
      ]
    }),
    ...(lab.study
      ? [
          '## Original experiment endpoints',
          presets[lab.study.settings.preset].name +
            ', day 30 + ' +
            lab.study.settings.duration +
            ' days, ' +
            lab.study.settings.repeats +
            ' paired seeds. Later manual edits are independent of these archived results.',
          ...lab.study.rows.map(
            (r) =>
              '- Seed ' +
              r.seed +
              ' · ' +
              r.arm +
              ' · ' +
              keys.map((k) => labels[k] + ' ' + fmt(k, r.metrics[k])).join(', '),
          ),
        ]
      : []),
    '## Reproducible World DNA',
    '```json',
    JSON.stringify(dna(lab)).replaceAll('<', '\\u003c'),
    '```',
  ]
    .join('\n\n')
    .replaceAll(/(\|[^\n]*)\n\n(?=[^\n]*\|)/g, '$1\n')
}
