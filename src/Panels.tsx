import { useState, type FormEvent } from 'react'
import {
  ArrowRight,
  ArrowDown,
  BookmarkPlus,
  Building2,
  ChevronRight,
  FlaskConical,
  FolderOpen,
  GitBranch,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  UserRound,
  Zap,
} from 'lucide-react'
import { generateBuildings } from './sim/land'
import { pendingPlan } from './schedule'
import { BASE, palette, presets, type DNA } from './lab'
import type { Config, Policy, Quality, RecordEvent } from './model'
import { affected, date, describe, letter, money, number, policies, policyKeys } from './data'
import { Dialog, Icon, Rows, type Page, type UI } from './ui'
import { Compare, Analytics, ExportBar } from './Compare'
import { examples, localModels, parse, translate } from './commands'
import { saved, remove } from './storage'
import { LIMITS, DEFAULT_POLICY } from './sim'
const names: Record<Page, string> = {
  city: 'City',
  new: 'New world',
  worlds: 'Worlds & saves',
  commands: 'Command centre',
  settings: 'Settings',
  analytics: 'City analytics',
  people: 'Citizens',
  buildings: 'Places & businesses',
  policy: 'God mode',
  branch: 'Branch timeline',
  compare: 'Multiverse',
  events: 'Butterfly effect',
  lab: 'Experiment Lab',
  report: 'Research report',
  edit: 'Edit universe',
  about: 'About JANUS',
}
export function Panels({ ui }: { ui: UI }) {
  const { page, open, w, b } = ui
  const close = () => open('city')
  if (page === 'city') return null
  return (
    <Dialog
      overlay={ui.overlay}
      key={page}
      title={names[page]}
      sub={
        page === 'lab'
          ? 'Controlled experiments'
          : page === 'commands'
            ? 'JANUS  /  Deterministic parser'
            : w.config.name + '  /  ' + b.name + '  /  Day ' + w.day
      }
      close={close}
      wide={['analytics', 'compare', 'events', 'report'].includes(page)}
    >
      {page === 'new' || page === 'lab' ? (
        <Setup ui={ui} />
      ) : page === 'branch' || page === 'edit' ? (
        <Fork ui={ui} />
      ) : page === 'worlds' ? (
        <Worlds ui={ui} />
      ) : page === 'policy' ? (
        <PolicyForm ui={ui} />
      ) : page === 'events' ? (
        <Events ui={ui} />
      ) : page === 'commands' ? (
        <Commands ui={ui} />
      ) : page === 'people' || page === 'buildings' ? (
        <Directory ui={ui} />
      ) : page === 'analytics' ? (
        <Analytics ui={ui} />
      ) : page === 'settings' || page === 'about' ? (
        <Settings ui={ui} />
      ) : (
        <Compare ui={ui} />
      )}
    </Dialog>
  )
}
function CityPreview({ config }: { config: Config }) {
  const blocks = generateBuildings(config)
  const colors = {
    Office: '#57d8f4',
    Park: '#54d594',
    Factory: '#edab68',
    Retail: '#bc91ea',
    Residential: '#7498bf',
    Civic: '#e3edf5',
  }
  return (
    <div className="cityPreview">
      <svg viewBox="0 0 120 132" aria-label="Land use preview" role="img">
        {blocks.map((b) => (
          <rect
            key={b.id}
            x={(b.id % 12) * 10}
            y={Math.floor(b.id / 12) * 10 + (b.id >= 84 ? 12 : 0)}
            width="8"
            height="8"
            rx="1.5"
            fill={colors[b.type]}
          />
        ))}
        <rect x="0" y="69" width="120" height="12" fill="#195789" />
        {[1, 5, 8, 11].map((x) => (
          <rect key={x} x={x * 10 + 3} y={68} width="2" height="14" fill="#9ac6d9" />
        ))}
      </svg>
      <div>
        <h3>Land use</h3>
        {Object.entries(colors).map(([type, col]) => (
          <em key={type}>
            <i style={{ background: col }} />
            {type} · {blocks.filter((b) => b.type === type).length}
          </em>
        ))}
      </div>
    </div>
  )
}
function Setup({ ui }: { ui: UI }) {
  const lab = ui.page === 'lab'
  const [config, change] = useState<Config>(lab ? BASE : { ...BASE, name: 'New Meridian' })
  const [economy, tune] = useState(0)
  const [preset, choose] = useState(0),
    [repeats, repeat] = useState(1),
    [duration, setDuration] = useState(180)
  function submit(e: FormEvent) {
    e.preventDefault()
    if (lab) ui.run({ type: 'experiment', settings: { config, preset, duration, repeats } }, 'compare')
    else
      ui.run(
        {
          type: 'new',
          config,
          warm: 0,
          patch: [
            undefined,
            { rent: 1.25, fuel: 2.1 },
            { capacity: 1.5, fare: 1.5 },
            { ubi: 8, tax: 0.2 },
          ][economy],
        },
        'city',
      )
  }
  return (
    <form onSubmit={submit}>
      {lab && (
        <>
          <label>
            Experiment
            <select aria-label="Experiment" value={preset} onChange={(e) => choose(+e.target.value)}>
              {presets.map((p, i) => (
                <option key={i} value={i}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            {presets[preset].desc} Begin with 30 days of common history and branch into three universes.
          </p>
          <div className="scenario">
            {['Baseline', ...presets[preset].arms].map((name, i) => (
              <div key={name}>
                <b style={{ color: palette[i] }}>
                  {letter(i)} · {name}
                </b>
                <span>{i ? describe(presets[preset].patches[i - 1]) : 'No change'}</span>
              </div>
            ))}
          </div>
        </>
      )}
      {!lab && (
        <label>
          City name
          <input
            required
            maxLength={42}
            value={config.name}
            onChange={(e) => change({ ...config, name: e.target.value })}
          />
        </label>
      )}
      <label>
        City preset
        <select
          value={config.preset}
          onChange={(e) => change({ ...config, preset: e.target.value as Config['preset'] })}
        >
          <option value="delta">River delta · balanced city</option>
          <option value="industrial">Industrial · more factories</option>
          <option value="green">Garden city · more parks and transit</option>
        </select>
      </label>
      <div className="fields">
        <label>
          Population
          <input
            type="number"
            required
            min={100}
            max={10000}
            value={config.population || ''}
            onChange={(e) => change({ ...config, population: +e.target.value })}
          />
        </label>
        <label>
          Random seed
          <input
            required
            type="number"
            min={0}
            max={4294967295}
            value={config.seed}
            onChange={(e) => change({ ...config, seed: +e.target.value })}
          />
        </label>
      </div>
      {!lab && (
        <>
          <CityPreview config={config} />
          <label>
            Starting conditions
            <select value={economy} onChange={(e) => tune(+e.target.value)}>
              <option value="0">Standard economy</option>
              <option value="1">Higher costs · 1.25× rent and $2.10/L fuel</option>
              <option value="2">Extra transit · 1.5× seats and $1.50 fare</option>
              <option value="3">Income support · $8 daily, 20% tax</option>
            </select>
          </label>
          <p>Day 0 records the initial settlement. Selected conditions apply from day 1.</p>
        </>
      )}
      {lab && (
        <div className="fields">
          <label>
            Days after branching
            <input
              required
              type="number"
              min={1}
              max={365}
              value={duration || ''}
              onChange={(e) => setDuration(+e.target.value)}
            />
          </label>
          <label>
            Seed replications
            <input
              type="number"
              required
              min={1}
              max={12}
              value={repeats || ''}
              onChange={(e) => repeat(+e.target.value)}
            />
          </label>
        </div>
      )}
      <p>
        {lab ? 'Each replication uses the next seed. All endpoints are exported. ' : ''}Your current
        workspace will be replaced. Save it first to return later.
      </p>
      <div className="actions">
        <button type="button" onClick={ui.save}>
          <BookmarkPlus />
          Save current
        </button>
        <button className="primary" type="submit">
          {lab ? <FlaskConical /> : <Plus />}
          {lab ? 'Run experiment' : 'Create world'}
        </button>
      </div>
    </form>
  )
}
function Fork({ ui }: { ui: UI }) {
  const { w, lab, b } = ui,
    edit = ui.page === 'edit'
  const [day, setDay] = useState(ui.focusDay)
  const [name, setName] = useState(
    edit ? b.name : 'Alternate ' + letter(Math.max(...lab.branches.map((b) => b.id)) + 1),
  )
  const [color, setColor] = useState(edit ? b.color : palette[lab.branches.length % palette.length])
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        ui.run(edit ? { type: 'edit', name, color } : { type: 'fork', name, color, day }, 'city')
      }}
    >
      <label>
        Universe name
        <input required value={name} maxLength={36} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="actions">
        {palette.map((c) => (
          <button
            aria-label={'Color ' + c}
            type="button"
            key={c}
            className={'swatch ' + (c === color ? 'chosen' : '')}
            onClick={() => setColor(c)}
            style={{ background: c }}
          />
        ))}
      </div>
      {!edit && (
        <>
          <label>
            Branch from day
            <input
              type="number"
              required
              value={day}
              min={0}
              max={w.day}
              onChange={(e) => setDay(+e.target.value)}
            />
          </label>
          <input
            aria-label="Historical day"
            type="range"
            value={day}
            min={0}
            max={w.day}
            onChange={(e) => setDay(+e.target.value)}
          />
          {w.history[day] && (
            <p>
              {date(day)} · {money(w.history[day].savings)} mean savings. The new universe inherits
              policy changes through this day. {b.name} stays intact.
            </p>
          )}
        </>
      )}
      <button className="purple" type="submit">
        <GitBranch />
        {edit ? 'Save changes' : 'Create branch'}
      </button>
    </form>
  )
}
function Worlds({ ui }: { ui: UI }) {
  const [items, setItems] = useState(saved)
  const load = (data: DNA) => ui.run({ type: 'load', dna: data }, 'city')
  return (
    <>
      <h3>One World. Infinite Possibilities.</h3>
      <p>
        Watch a city evolve, fork its history, then compare the same resident under different decisions.
      </p>
      <div className="actions">
        <button className="primary" onClick={() => ui.open('new')}>
          <Plus />
          New world
        </button>
        <button onClick={ui.save}>
          <BookmarkPlus />
          Save checkpoint
        </button>
        <button onClick={ui.show}>
          <Play />
          Showcase
        </button>
      </div>
      <h3>Universes</h3>
      {ui.lab.branches.map((x) => (
        <button
          className="entry"
          key={x.id}
          onClick={() => ui.run({ type: 'switch', id: x.id }, 'city')}
        >
          <b style={{ color: x.color }}>{letter(x.id)}</b>
          {x.name}
          <em>Day {x.world.day}</em>
          <ChevronRight />
        </button>
      ))}
      <h3>Time capsules</h3>
      <p>
        Saved in this browser or desktop profile. Export World DNA to move a world between installations.
      </p>
      {!items.length && <p>No checkpoints yet.</p>}
      {items.map((s) => (
        <div key={s.id} className="row">
          <button className="entry" onClick={() => load(s.data)}>
            <FolderOpen />
            {s.title}
            <em>{new Date(s.id).toLocaleDateString()}</em>
          </button>
          <Icon
            icon={Trash2}
            label="Delete checkpoint"
            action={() => {
              if (confirm('Delete this checkpoint?')) {
                remove(s.id)
                setItems(saved())
              }
            }}
          />
        </div>
      ))}
      <h3>Import & export</h3>
      <label className="file">
        <Upload />
        Import World DNA
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            try {
              if (file.size > 2000000) throw Error()
              load(JSON.parse(await file.text()))
            } catch {
              alert('Choose a JANUS JSON file under 2 MB.')
            }
          }}
        />
      </label>
      <ExportBar ui={ui} />
    </>
  )
}
function PolicyForm({ ui }: { ui: UI }) {
  const old = ui.w.policy
  const [values, set] = useState(old)
  const [delay, wait] = useState(0),
    [duration, span] = useState(0)
  const pending = pendingPlan(ui.b)
  if (pending)
    return (
      <>
        <h3>Timed intervention</h3>
        <p>{describe(pending.patch)}</p>
        <p>
          Effective on day {pending.begin + 1}{' '}
          {pending.end
            ? 'through day ' + pending.end + '. The previous values resume the next day.'
            : 'and ongoing.'}
        </p>
        <p>
          Continue the clock or advance to the next boundary to complete the scheduled change. You can
          fork from a day before the decision to try another policy.
        </p>
        <button
          onClick={() =>
            ui.run(
              {
                type: 'advance',
                sync: false,
                days: Math.min(
                  365,
                  (pending.begin > ui.w.day ? pending.begin : pending.end!) - ui.w.day,
                ),
              },
              'city',
            )
          }
        >
          Advance toward boundary
        </button>
      </>
    )
  const patch: Partial<Policy> = {}
  for (const k of policyKeys) if (values[k] !== old[k]) patch[k] = values[k]
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        ui.run({ type: 'policy', patch, delay, duration }, 'city')
      }}
    >
      <p>
        {ui.b.name} · Starts on day {ui.w.day + delay + 1}
        {duration
          ? ' through day ' + (ui.w.day + delay + duration) + '. Prior values then resume.'
          : '. Changes persist until replaced.'}
      </p>
      <details>
        <summary>Start date & duration</summary>
        <div className="fields">
          <label>
            Days to wait
            <input
              type="number"
              min={0}
              max={365}
              required
              value={delay}
              onChange={(e) => wait(+e.target.value)}
            />
          </label>
          <label>
            Duration in days
            <input
              type="number"
              min={0}
              max={365}
              required
              value={duration}
              onChange={(e) => span(+e.target.value)}
            />
          </label>
        </div>
        <p>
          Zero duration keeps the policy in place. Only one timed change can be pending per universe.
        </p>
      </details>
      <div className="actions">
        <button type="button" onClick={() => set({ ...values, fuel: Math.min(15, old.fuel * 2) })}>
          Double fuel price
        </button>
        <button type="button" onClick={() => set({ ...values, fare: 0 })}>
          Free transit
        </button>
        <button type="button" onClick={() => set(DEFAULT_POLICY)}>
          Defaults
        </button>
      </div>
      {policyKeys.map((k) => (
        <label className="policy" key={k}>
          <span>
            {policies[k][0]} · {policies[k][1]}
            <em>{policies[k][2]}</em>
          </span>
          <input
            type="number"
            required
            aria-label={policies[k][0]}
            min={LIMITS[k][0]}
            max={LIMITS[k][1]}
            step="0.01"
            value={values[k]}
            onChange={(e) => set({ ...values, [k]: +e.target.value })}
          />
        </label>
      ))}
      <button type="submit" className="primary" disabled={!Object.keys(patch).length}>
        <Zap />
        Apply intervention
      </button>
    </form>
  )
}
function Directory({ ui }: { ui: UI }) {
  const { w, search, setSearch } = ui
  const poor = search === '@poorest'
  const [page, set] = useState(0)
  const q = search.trim().toLowerCase()
  const list =
    ui.page === 'people'
      ? poor
        ? [...w.citizens].sort((a, b) => a.savings - b.savings)
        : w.citizens
      : w.buildings
  const filtered = list.filter(
    (x) =>
      poor ||
      x.name.toLowerCase().includes(q) ||
      x.id.toString() === q ||
      ('type' in x && x.type.toLowerCase().includes(q)),
  )
  return (
    <>
      <label>
        {poor ? 'Ranked by lowest savings' : 'Search by name or ID'}
        <input
          type="search"
          value={poor ? '' : search}
          placeholder={poor ? 'Start typing to clear ranking' : 'Search…'}
          onChange={(e) => {
            setSearch(e.target.value)
            set(0)
          }}
        />
      </label>
      <div className="row">
        <code>{number(filtered.length)} matches</code>
        <div className="actions">
          <button disabled={!page} onClick={() => set(page - 1)}>
            Previous
          </button>
          <button disabled={filtered.length <= (page + 1) * 25} onClick={() => set(page + 1)}>
            Next
          </button>
        </div>
      </div>
      {filtered.slice(page * 25, page * 25 + 25).map((x) => (
        <button
          className="entry"
          key={x.id}
          onClick={() => ('home' in x ? ui.person(x.id) : ui.place(x.id, true))}
        >
          {'home' in x ? <UserRound /> : <Building2 />}
          <span>
            {x.name} <code>#{x.id}</code>
          </span>
          <em>{'home' in x ? money(x.savings, 2) : x.type}</em>
          <ChevronRight />
        </button>
      ))}
    </>
  )
}
function Events({ ui }: { ui: UI }) {
  const { w, event, setEvent } = ui
  const [query, search] = useState('')
  const e = w.events[event] ?? w.events.at(-1)!
  const node = (x: RecordEvent) => (
    <button
      key={x.id}
      className={'entry ' + (e.id === x.id ? 'highlight' : '')}
      onClick={() => setEvent(x.id)}
    >
      <code>D{x.day}</code>
      {x.title}
    </button>
  )
  const links = w.events.filter((x) => x.parents.includes(e.id))
  const filtered = w.events.filter((x) => x.title.toLowerCase().includes(query.toLowerCase())).reverse()
  return (
    <div className="split">
      <div>
        <label>
          Recorded events
          <input
            type="search"
            placeholder="Search the event log"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <div className="eventList">{filtered.map(node)}</div>
      </div>
      <div className="graph">
        <small>Recorded inputs</small>
        {e.parents.length ? e.parents.map((i) => node(w.events[i])) : <p>No upstream link recorded.</p>}
        <ArrowDown />
        <article>
          <small>
            Event {letter(ui.b.id)}.{e.id} · Day {e.day}
          </small>
          <h3>{e.title}</h3>
          <p>{e.detail}</p>
          <div className="actions">
            {e.citizen != null && <button onClick={() => ui.person(e.citizen!)}>View citizen</button>}
            {e.building != null && (
              <button onClick={() => ui.place(e.building!, true)}>Inspect place</button>
            )}
          </div>
        </article>
        <ArrowDown />
        <small>Downstream · {links.length}</small>
        {links.length ? links.map(node) : <p>No downstream link recorded.</p>}
        <p>Arrows show inputs recorded by the model. Several factors can contribute to any decision.</p>
      </div>
    </div>
  )
}
function Commands({ ui }: { ui: UI }) {
  const [q, change] = useState(''),
    [err, error] = useState(''),
    [models, setModels] = useState<string[]>([]),
    [waiting, wait] = useState(false)
  function submit(e: FormEvent) {
    e.preventDefault()
    try {
      const cmd = parse(q, ui.w.policy)
      switch (cmd.kind) {
        case 'policy':
          ui.run({ type: 'policy', patch: cmd.patch }, 'city')
          break
        case 'branch':
          ui.run(
            { type: 'fork', name: cmd.name, color: palette[ui.lab.branches.length % 6], day: ui.w.day },
            'city',
          )
          break
        case 'city':
          ui.run({ type: 'new', config: { ...BASE, population: cmd.population }, warm: 0 }, 'city')
          break
        case 'advance':
          ui.run({ type: 'advance', days: cmd.days, sync: false }, 'city')
          break
        case 'compare':
          ui.setMetric('unemployment')
          ui.open('compare')
          break
        case 'poor':
          ui.open('people')
          ui.setSearch('@poorest')
          break
        case 'affected': {
          const x = affected(ui.lab.branches)[0]
          if (!x) throw Error('Compare at least two universes on the same day with differing savings.')
          ui.person(x.id)
          break
        }
        case 'analytics':
          ui.open('analytics')
          break
        case 'events': {
          const x = ui.w.events.findLast((x) => x.building === ui.building && x.title.includes('closed'))
          if (!x) throw Error('No closure is recorded for the selected building.')
          ui.open('events')
          ui.setEvent(x.id)
          break
        }
      }
    } catch (e) {
      error((e as Error).message)
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="row">
        <Search />
        <input
          autoFocus
          required
          value={q}
          maxLength={300}
          placeholder="Type a command…"
          onChange={(e) => {
            change(e.target.value)
            error('')
          }}
        />
        <button type="submit" className="primary">
          Run
          <ArrowRight />
        </button>
      </div>
      {err && (
        <p role="alert" className="warning">
          {err}
        </p>
      )}
      <p>
        Commands run on the active universe. Select an example to edit before running. Impact ranks the
        range of each resident’s savings across all aligned universes.
      </p>
      {examples
        .filter((x) => x.toLowerCase().includes(q.toLowerCase()) || q.length > 15)
        .map((x) => (
          <button
            type="button"
            key={x}
            className="entry"
            onClick={() => {
              change(x)
              error('')
            }}
          >
            {x}
          </button>
        ))}
      <h3>Optional local translation</h3>
      <p>
        Ollama on 127.0.0.1:11434 can translate text to a command for review. Only Run executes a
        validated command.
      </p>
      <button
        type="button"
        disabled={waiting}
        onClick={async () => {
          try {
            wait(true)
            const ms = await localModels()
            setModels(ms)
            error(ms.length ? '' : 'No local models installed.')
          } catch {
            error('Local service unavailable. Offline commands still work.')
          } finally {
            wait(false)
          }
        }}
      >
        Detect local models
      </button>
      {models.map((m) => (
        <button
          type="button"
          key={m}
          disabled={waiting || !q}
          onClick={async () => {
            try {
              wait(true)
              const out = await translate(m, q)
              parse(out, ui.w.policy)
              change(out)
              error('Review the translated command before running.')
            } catch {
              error('Unsupported translation or local service unavailable.')
            } finally {
              wait(false)
            }
          }}
        >
          Translate with {m}
        </button>
      ))}
    </form>
  )
}
function Settings({ ui }: { ui: UI }) {
  const { prefs: p, setPrefs: set, stats } = ui
  return (
    <>
      <label>
        Graphics quality
        <select value={p.quality} onChange={(e) => set({ ...p, quality: e.target.value as Quality })}>
          {['Low', 'Medium', 'High', 'Ultra'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label className="row">
        Reduced motion
        <input type="checkbox" checked={!p.motion} onChange={() => set({ ...p, motion: !p.motion })} />
      </label>
      <label className="row">
        Map labels
        <input type="checkbox" checked={p.labels} onChange={() => set({ ...p, labels: !p.labels })} />
      </label>
      <label className="row">
        Night lighting
        <input type="checkbox" checked={p.night} onChange={() => set({ ...p, night: !p.night })} />
      </label>
      <label>
        Interface sound · {Math.round(p.sound * 100)}%
        <input
          type="range"
          min="0"
          max="1"
          step=".05"
          value={p.sound}
          onChange={(e) => set({ ...p, sound: +e.target.value })}
        />
      </label>
      <Rows
        rows={[
          [stats.renderer || 'Renderer', stats.fps + ' FPS · ' + stats.calls + ' draws'],
          ['Seed', ui.w.config.seed],
          ['Local model', 'Optional in Commands'],
        ]}
      />
      <h3>JANUS / 0.1.0</h3>
      <p>One World. Infinite Possibilities.</p>
      <p>
        Each day households choose work travel and spending. Firms review staffing every 14 days. Public
        accounts reflect taxes, transfers, civic costs and transit subsidies. This is an experimental
        model of a fictional city, with synthetic uncalibrated parameters.
      </p>
      <p>
        Space plays or pauses. K opens commands. B branches. Escape returns to the city. Drag the scene
        to orbit, right-drag to pan and scroll to zoom.
      </p>
      <div className="actions">
        <button onClick={() => ui.open('worlds')}>Data & saves</button>
        <button onClick={ui.show}>
          <Play />
          Showcase
        </button>
      </div>
    </>
  )
}
