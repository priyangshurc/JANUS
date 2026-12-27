import type { Policy } from './model'
export const examples = [
  'Increase fuel prices by 40 percent',
  'Make public transportation free',
  'Introduce a 15 percent income tax',
  'Create a new universe called Green Future',
  'Advance the simulation by 90 days',
  'Compare unemployment across all timelines',
  'Show me the poorest households',
  'Find the citizen most affected by this intervention',
  'Show me what changed over the last month',
  'Create a city with 5000 residents',
  'Explain why this business closed',
]
type Command =
  | { kind: 'policy'; patch: Partial<Policy> }
  | { kind: 'branch'; name: string }
  | { kind: 'advance'; days: number }
  | { kind: 'city'; population: number }
  | { kind: 'compare' | 'poor' | 'affected' | 'analytics' | 'events' }
export function parse(text: string, policy: Policy): Command {
  const s = text
    .trim()
    .replace(/[.!?]$/, '')
    .trim()
    .replace(/\s+/g, ' ')
  let m: RegExpMatchArray | null
  if (
    (m = s.match(
      /^(increase|raise|decrease|reduce) (?:the )?fuel prices? by (\d{1,3})(?: ?%| percent)$/i,
    ))
  ) {
    const fuel = +(
      policy.fuel *
      (1 + ((/increase|raise/i.test(m[1]) ? 1 : -1) * Number(m[2])) / 100)
    ).toFixed(2)
    if (fuel >= 0 && fuel <= 15 && fuel !== policy.fuel) return { kind: 'policy', patch: { fuel } }
  }
  if (/^(?:make )?(?:public )?trans(?:it|port|portation) free$|^free (?:public )?transit$/i.test(s))
    return { kind: 'policy', patch: { fare: 0 } }
  if ((m = s.match(/^(?:introduce a |set )?(\d{1,2})(?: ?%| percent) income tax$/i)) && +m[1] <= 60)
    return { kind: 'policy', patch: { tax: +m[1] / 100 } }
  if (
    (m = s.match(
      /^(?:create (?:a )?(?:new )?(?:universe|branch) (?:called |named )?|branch )([\p{L}\d][\p{L} .\d-]{0,39})$/iu,
    ))
  )
    return { kind: 'branch', name: m[1] }
  if (
    (m = s.match(/^advance (?:the simulation )?(?:by )?(\d{1,3}) days?$/i)) &&
    +m[1] <= 365 &&
    +m[1] > 0
  )
    return { kind: 'advance', days: +m[1] }
  if (
    (m = s.match(/^create a city with (\d{3,5}) (?:residents|citizens)$/i)) &&
    +m[1] >= 100 &&
    +m[1] <= 10000
  )
    return { kind: 'city', population: +m[1] }
  const queries = ['compare', 'poor', 'affected', 'analytics', 'events'] as const
  const i = examples.findIndex((x) => x.toLowerCase() === s.toLowerCase())
  if (i === 10) return { kind: 'events' }
  if (i >= 5 && i <= 8) return { kind: queries[i - 5] }
  throw Error('Unsupported command or value. Choose an example and edit its numbers.')
}
const host = 'http://127.0.0.1:11434'
export async function localModels(): Promise<string[]> {
  const r = await fetch(host + '/api/tags', { signal: AbortSignal.timeout(3000) })
  return (await r.json()).models.map((m: { name: string }) => m.name)
}
export async function translate(model: string, text: string) {
  const r = await fetch(host + '/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(30000),
    body: JSON.stringify({
      model,
      stream: false,
      options: { temperature: 0, num_predict: 60 },
      prompt:
        'Translate the request to exactly one supported simulation command. Change numbers or names as appropriate. No commentary. Valid examples:\n' +
        examples.join('\n') +
        '\nRequest: ' +
        text.slice(0, 300),
    }),
  })
  if (!r.ok) throw Error('Local model did not respond. Use the offline parser.')
  return String((await r.json()).response)
    .trim()
    .slice(0, 300)
}
