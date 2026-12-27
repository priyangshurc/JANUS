import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Box,
  Boxes,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Compass,
  FastForward,
  FlaskConical,
  GitBranch,
  Globe2,
  History,
  Landmark,
  Layers3,
  MapPin,
  Maximize2,
  Minus,
  Moon,
  Network,
  PanelRightOpen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  SkipForward,
  Sun,
  UsersRound,
  X,
  Zap,
} from 'lucide-react'
import { pendingPlan } from './schedule'
import { BASE, type Job, type Lab } from './lab'
import { date, letter, number } from './data'
import { createCity } from './city'
import type { City, Layer } from './model'
import { checkpoint, chime, preferences } from './storage'
import { Icon, type Page, type UI } from './ui'
import { Inspector } from './Inspector'
import { Panels } from './Panels'
import logo from '../assets/icon.svg'
import './style.css'

const pins = [
  [64, 'Meridian Spire', Building2, '#5fe3ff'],
  [87, 'South Quay', Landmark, '#bfa3ff'],
  [78, 'Riverside Mall', MapPin, '#74edc3'],
] as const
const layers: Record<Layer, string> = {
  city: 'City view',
  traffic: 'Traffic',
  revenue: 'Revenue',
  occupancy: 'Occupancy',
}
const fresh = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
const intro: Job = { type: 'new', warm: 30, config: BASE }
const steps = [
  'Port Aurora  ·  5,000 residents',
  'Meet Noor Keller at home',
  'Follow Noor to work',
  'Start three worlds from day 30',
  'Compare unemployment on day 210',
  'Track Noor’s savings across all three worlds',
  'Trace a staffing decision at Atlas Works',
  'Compare the costs of each policy',
  'Explore the city',
]
function App() {
  const [lab, update] = useState<Lab>({ active: 0, branches: [] })
  const [page, setPage] = useState<Page>('city'),
    [menu, drop] = useState('')
  const [mode, inspect] = useState<'person' | 'place' | 'pulse'>('pulse')
  const [expanded, expand] = useState(innerWidth > 850),
    [follow, track] = useState(false)
  const [citizen, pick] = useState(0),
    [building, select] = useState(64),
    [event, setEvent] = useState(-1)
  const [search, setSearch] = useState(''),
    [metric, setMetric] = useState<UI['metric']>('unemployment')
  const [layer, setLayer] = useState<Layer>('city'),
    [prefs, change] = useState(preferences)
  const [stats, setStats] = useState<UI['stats']>({ fps: 0, calls: 0, renderer: '' })
  const [playing, play] = useState(false),
    [speed, rate] = useState(1),
    [busy, working] = useState('')
  const [toast, message] = useState(''),
    [error, fail] = useState(''),
    [cine, cinema] = useState(false)
  const [focus, preview] = useState<number | null>(null),
    [progress, tell] = useState(0)
  const [guide, stage] = useState(-1),
    [dirty, mark] = useState(false)
  const worker = useRef<Worker | null>(null),
    pending = useRef<Worker | null>(null)
  const viewport = useRef<HTMLDivElement>(null),
    camera = useRef<City | null>(null)
  const markers = useRef<HTMLDivElement>(null),
    timeout = useRef(0),
    guideTimer = useRef(0)
  const current = useRef(lab)
  current.current = lab
  const [ready, setReady] = useState(false)
  const b = lab.branches.find((x) => x.id === lab.active)!,
    w = b?.world
  function notify(t: string) {
    message(t)
    clearTimeout(timeout.current)
    timeout.current = window.setTimeout(() => message(''), 3200)
  }
  function open(p: Page) {
    setPage(p)
    drop('')
    setSearch('')
    setEvent(-1)
    if (p !== 'city') play(false)
    if (p !== 'branch') preview(null)
  }
  function person(id: number) {
    pick(id)
    track(false)
    inspect('person')
    expand(true)
    open('city')
  }
  function place(id: number, zoom = false) {
    select(id)
    track(false)
    inspect('place')
    expand(true)
    open('city')
    if (zoom) camera.current?.camera('focus', id)
  }
  function cancel() {
    if (pending.current && worker.current !== pending.current) {
      pending.current.terminate()
      pending.current = null
      working('')
      tell(0)
      stage(-1)
    }
  }
  function run(job: Job, next?: Page) {
    if (pending.current) {
      if (job.type !== 'advance' || job.days > 1) notify('Waiting for the current step. Please retry.')
      return
    }
    const replace = ['load', 'new', 'experiment'].includes(job.type)
    if (
      replace &&
      dirty &&
      guide < 0 &&
      job !== intro &&
      !confirm('Replace the current unsaved workspace? Cancel to save a checkpoint first.')
    )
      return
    const task = replace ? fresh() : worker.current!
    pending.current = task
    if (
      job.type === 'experiment' ||
      job.type === 'load' ||
      job.type === 'new' ||
      job.type === 'fork' ||
      (job.type === 'advance' && (job.sync || job.days > 7))
    )
      working(job.type)
    function reject(s: string) {
      if (replace) task.terminate()
      pending.current = null
      working('')
      play(false)
      stage(-1)
      tell(0)
      fail(s)
    }
    task.onerror = (e) => reject(e.message || 'Simulation worker failed.')
    task.onmessage = ({ data }) => {
      if (data.error) {
        reject(data.error)
        return
      }
      if (data.progress !== undefined) {
        tell(data.progress)
        return
      }
      const result: Lab = data.result
      if (data.single) {
        const other = current.current.branches.filter((x) => x.id !== result.active)
        result.branches = [...other, ...result.branches].sort((a, b) => a.id - b.id)
      }
      if (replace) {
        worker.current?.terminate()
        worker.current = task
        inspect('pulse')
        track(false)
        pick(Math.min(4041, result.branches[0].world.config.population - 1))
        select(64)
        setLayer('city')
        camera.current?.camera('reset')
      }
      if (job.type !== 'switch') mark(job !== intro && job.type !== 'load')
      pending.current = null
      update(result)
      current.current = result
      working('')
      tell(0)
      preview(null)
      if (job.type === 'policy')
        notify('Policy recorded · starts on day ' + (w.day + (job.delay ?? 0) + 1))
      if (job.type === 'fork') {
        chime(prefs.sound)
        notify('Branch created · ' + job.name)
      }
      if (job.type === 'load') notify('Checkpoint restored')
      if (next) open(next)
    }
    task.postMessage(job)
  }
  function save() {
    if (pending.current) {
      play(false)
      notify('Finishing the current day. Save again in a moment.')
      return
    }
    try {
      checkpoint(lab)
      mark(false)
      chime(prefs.sound)
      notify('Checkpoint saved · Day ' + w.day)
      if (page !== 'city') open('city')
    } catch {
      fail('Local storage unavailable or full. Export World DNA to keep a copy.')
    }
  }
  function setPrefs(p: UI['prefs']) {
    change(p)
    try {
      localStorage.setItem('janus/prefs', JSON.stringify(p))
    } catch {
      notify('Settings kept for this session only')
    }
    if (p.sound !== prefs.sound) chime(p.sound)
  }
  function togglePlay() {
    preview(null)
    drop('')
    play((x) => !x)
  }
  function advance(days: number) {
    play(false)
    drop('')
    run({ type: 'advance', days, sync: false })
  }
  function stopShow() {
    clearTimeout(guideTimer.current)
    stage(-1)
    cinema(false)
    camera.current?.camera('reset')
    open('city')
    inspect('pulse')
    track(false)
  }
  function show() {
    play(false)
    if (pending.current) {
      notify('The clock is pausing. Start the showcase again once this step finishes.')
      return
    }
    if (dirty && !confirm('Start the showcase in a fresh workspace? Cancel to save first.')) return
    open('city')
    stage(0)
    mark(false)
    run(intro)
  }
  function toggleCine() {
    if (guide >= 0) {
      stopShow()
      return
    }
    cinema(!cine)
    track(false)
    camera.current?.camera(cine ? 'reset' : prefs.motion ? 'orbit' : 'reset')
    drop('')
  }
  useEffect(() => {
    run(intro)
    return () => {
      worker.current?.terminate()
      pending.current?.terminate()
    }
  }, [])
  useEffect(() => {
    if (!ready || !viewport.current) return
    const city = createCity(viewport.current, {
      onSelect: (id) => place(id),
      onStats: setStats,
      onProject: (positions) => {
        const elements = markers.current?.children
        if (!elements) return
        pins.forEach(([id], i) => {
          const node = elements[i] as HTMLElement,
            pt = positions[id]
          if (node && pt) {
            node.style.transform =
              'translate3d(' +
              Math.round(pt.x) +
              'px,' +
              Math.round(pt.y) +
              'px,0) translate(-50%,-100%)'
            node.style.visibility =
              pt.visible &&
              pt.y > 90 &&
              pt.y < viewport.current!.clientHeight - 146 &&
              pt.x > 100 &&
              pt.x < viewport.current!.clientWidth - 85
                ? 'visible'
                : 'hidden'
          }
        })
      },
    })
    camera.current = city
    return () => city.dispose()
  }, [ready])
  useEffect(() => {
    if (w && !ready) setReady(true)
  }, [w])
  useEffect(() => {
    if (layer !== 'city' && innerWidth <= 850) expand(false)
  }, [layer])
  const target =
    mode === 'person' && w
      ? follow && w.citizens[citizen].mode !== 'Home'
        ? (w.citizens[citizen].work ?? w.citizens[citizen].home)
        : w.citizens[citizen].home
      : mode === 'place'
        ? building
        : null
  useEffect(() => {
    if (!w || !ready) return
    camera.current?.update({
      buildings: w.buildings,
      seed: w.config.seed,
      layer,
      selected: target,
      quality: prefs.quality,
      night: prefs.night,
      motion: prefs.motion && page === 'city',
    })
  }, [ready, w, layer, target, prefs, page])
  useEffect(() => {
    if (follow && target != null) camera.current?.camera('focus', target)
  }, [follow, target])
  useEffect(() => {
    if (!playing) return
    const tick = setInterval(() => {
      if (!pending.current) run({ type: 'advance', days: 1, sync: false })
    }, 1000 / speed)
    return () => clearInterval(tick)
  }, [playing, speed])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!w || e.defaultPrevented) return
      if (e.key === 'Escape') {
        if (guide >= 0) {
          e.preventDefault()
          stopShow()
        } else if (cine) toggleCine()
        else if (menu) drop('')
        else if (page === 'city') {
          inspect('pulse')
          track(false)
        }
        return
      }
      if (
        page !== 'city' ||
        cine ||
        guide >= 0 ||
        busy ||
        error ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        togglePlay()
      }
      if (e.key.toLowerCase() === 'k') open('commands')
      if (e.key.toLowerCase() === 'b') open('branch')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (guide < 0 || busy || !w) return
    const cam = camera.current,
      hero = w.citizens[Math.min(4041, w.citizens.length - 1)]
    if (guide === 0) {
      cinema(true)
      if (prefs.motion) cam?.camera('orbit')
    }
    if (guide === 1) {
      cinema(false)
      person(hero.id)
      cam?.camera('focus', hero.home)
    }
    if (guide === 2) place(hero.work ?? hero.home, true)
    if (guide === 3) {
      cam?.camera('reset')
      inspect('pulse')
      setMetric('unemployment')
      open('lab')
    }
    if (guide === 4 && lab.branches.length < 3) {
      run(
        { type: 'experiment', settings: { config: BASE, preset: 0, duration: 180, repeats: 1 } },
        'compare',
      )
      return
    }
    if (guide === 5) {
      open('compare')
      setTimeout(() => document.querySelector('.cards')?.scrollIntoView({ block: 'center' }), 100)
    }
    if (guide === 6) {
      if (lab.active !== 1) {
        run({ type: 'switch', id: 1 }, 'events')
      }
    }
    if (guide === 7) {
      open('report')
      setTimeout(() => document.querySelector('.scroll')?.scrollIntoView({ block: 'start' }), 140)
    }
    if (guide === 8) {
      open('city')
      cinema(true)
      if (prefs.motion) cam?.camera('orbit')
    }
    guideTimer.current = window.setTimeout(() => (guide < 8 ? stage(guide + 1) : stopShow()), 8000)
    return () => clearTimeout(guideTimer.current)
  }, [guide, busy])
  useEffect(() => {
    if (guide === 6 && page === 'events')
      setEvent(w.events.find((e) => e.title.includes('Atlas Works') && e.parents.length)?.id ?? -1)
  }, [page, guide])
  useEffect(() => {
    const mq = matchMedia('(max-width:850px)')
    const resize = () => expand(!mq.matches)
    mq.addEventListener('change', resize)
    return () => mq.removeEventListener('change', resize)
  }, [])
  if (!w)
    return (
      <div className="splash">
        <img src={logo} />
        <h1>JANUS</h1>
        <p>{error || 'Simulating the first 30 days…'}</p>
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </div>
    )
  const overlay = (
    <>
      {guide >= 0 && (guide === 0 || guide === 8) && (
        <div className="titleScene">
          <img src={logo} />
          <strong>JANUS</strong>
          <div>
            {guide === 0
              ? 'One World. Infinite Possibilities.'
              : 'Every Decision Creates Another Future.'}
          </div>
        </div>
      )}
      {guide >= 0 && (
        <div className="guide glass">
          <small>JANUS / 0{guide + 1}</small>
          <strong>{steps[guide]}</strong>
          <Icon icon={X} label="Exit showcase" action={stopShow} />
        </div>
      )}
      {toast && (
        <div className="toast glass" role="status">
          {toast}
        </div>
      )}
      {(busy || error) && (
        <div className="veil">
          <div className="notice glass">
            {error ? (
              <>
                {error}
                <Icon icon={X} label="Dismiss" action={() => fail('')} />
              </>
            ) : (
              <>
                <b>
                  {busy === 'experiment'
                    ? 'Simulating paired worlds…'
                    : busy === 'load'
                      ? 'Replaying decisions…'
                      : 'Simulating…'}
                </b>
                {busy === 'experiment' && <progress value={progress} max={1} />}
                {worker.current !== pending.current && <button onClick={cancel}>Cancel</button>}
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
  const ui: UI = {
    overlay,
    lab,
    b,
    w,
    page,
    open,
    citizen,
    person,
    building,
    place,
    run,
    notify,
    save,
    prefs,
    setPrefs,
    layer,
    setLayer,
    city: camera.current,
    focusDay: focus ?? w.day,
    metric,
    setMetric,
    event,
    setEvent,
    search,
    setSearch,
    show,
    stats,
    isBusy: !!busy,
  }
  const cam = (m: Parameters<City['camera']>[0]) => {
    camera.current?.camera(m)
    track(false)
  }
  const toggle = (s: string) => drop(menu === s ? '' : s)
  const day = focus ?? w.day
  return (
    <main
      className={
        (cine ? 'cine ' : '') +
        (prefs.motion ? '' : 'reduced ') +
        (expanded ? 'expanded ' : '') +
        (guide >= 0 ? 'guided' : '')
      }
      data-day={w.day}
      data-fps={stats.fps}
      data-draws={stats.calls}
      onPointerDown={(e) => {
        if (menu && !(e.target as Element).closest('.dropdown')) drop('')
      }}
    >
      <div ref={viewport} className="scene" inert={guide >= 0 || !!busy || !!error} />
      <div className="wash" />
      <div
        inert={guide >= 0 || !!busy || !!error}
        className={
          'pins ' + (!prefs.labels || cine || layer !== 'city' || mode !== 'pulse' ? 'off' : '')
        }
        ref={markers}
      >
        {pins.map(([id, label, I, col]) => (
          <button
            key={id}
            style={{ '--pin': col } as React.CSSProperties}
            onClick={() => place(id, true)}
          >
            <I />
            {label}
          </button>
        ))}
      </div>
      <div className="hud" inert={guide >= 0 || !!busy || !!error}>
        <header className="top">
          <button
            className="brand"
            aria-label="JANUS home"
            title="Worlds and saves"
            onClick={() => open('worlds')}
          >
            <img src={logo} />
            <strong>JANUS</strong>
          </button>
          <nav>
            {(
              [
                ['city', Boxes, 'Simulation'],
                ['compare', GitBranch, 'Multiverse'],
                ['lab', FlaskConical, 'Experiment Lab'],
              ] as const
            ).map(([p, I, t]) => (
              <button
                aria-label={t}
                key={p}
                className={p === 'city' ? 'active' : ''}
                onClick={() => (p === 'city' ? cam('reset') : open(p))}
              >
                <I />
                <span>{t}</span>
              </button>
            ))}
          </nav>
          <div className="tools">
            <button className="tourLink" aria-label="Start showcase" onClick={show}>
              <Clapperboard />
              Showcase
            </button>
            <button className="command" aria-label="Commands" onClick={() => open('commands')}>
              <Search />
              <span>Commands</span>
              <kbd>K</kbd>
            </button>
            <Icon icon={Save} label="Save checkpoint" action={save} cls={dirty ? 'dirty' : ''} />
            <Icon icon={Settings2} label="Settings" action={() => open('settings')} />
            <Icon icon={Maximize2} label="Cinematic view" action={toggleCine} />
          </div>
        </header>
        <section className="heading">
          <button onClick={() => open('worlds')}>
            <h1>{w.config.name}</h1>
            <ChevronDown />
          </button>
          <button className="universe" onClick={() => open('compare')}>
            <i style={{ background: b.color, color: b.color }} />
            Universe {letter(b.id)}
            <span>/</span>
            {b.name}
            <ChevronRight />
          </button>
        </section>
        <div className="rail glass">
          <Icon icon={Globe2} label="Worlds and saves" action={() => open('worlds')} />
          <Icon
            icon={UsersRound}
            label="Citizens"
            action={() => open('people')}
            active={mode === 'person'}
          />
          <Icon
            icon={Building2}
            label="Buildings"
            action={() => open('buildings')}
            active={mode === 'place'}
          />
          <Icon icon={ChartNoAxesCombined} label="Analytics" action={() => open('analytics')} />
          <Icon icon={Network} label="Butterfly effect" action={() => open('events')} />
          <hr className="smallTour" />
          <Icon cls="smallTour" icon={Clapperboard} label="Start showcase" action={show} />
        </div>
        {expanded ? (
          <Inspector
            ui={ui}
            mode={mode}
            hide={() => expand(false)}
            close={() => {
              inspect('pulse')
              track(false)
              expand(innerWidth > 850)
            }}
            follow={follow}
            toggle={() => track(!follow)}
          />
        ) : (
          <Icon
            icon={PanelRightOpen}
            label="Show inspector"
            action={() => expand(true)}
            cls="glass restore"
          />
        )}
        <div className="mapControls">
          <div className="dropdown">
            <button className="glass layer" onClick={() => toggle('layer')}>
              <Layers3 />
              {layers[layer]}
              <ChevronDown />
            </button>
            {menu === 'layer' && (
              <div className="menu glass">
                {(Object.keys(layers) as Layer[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => {
                      setLayer(l)
                      drop('')
                    }}
                  >
                    {layers[l]}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="glass navTools">
            <Icon icon={Minus} label="Zoom out" action={() => cam('zoomOut')} />
            <Icon icon={Plus} label="Zoom in" action={() => cam('zoomIn')} />
            <hr />
            <Icon icon={Compass} label="Reset camera" action={() => cam('reset')} />
            <Icon icon={Box} label="Top-down view" action={() => cam('top')} />
            <Icon
              icon={prefs.night ? Sun : Moon}
              label="Toggle night"
              action={() => setPrefs({ ...prefs, night: !prefs.night })}
            />
          </div>
          {layer !== 'city' && (
            <div className={'scale glass ' + layer}>
              Low <i /> High
            </div>
          )}
        </div>
        <button className="god glass" onClick={() => open('policy')}>
          <Zap />
          God mode{pendingPlan(b) && <code> · Timed</code>}
        </button>
        <footer className="glass">
          <div className="clock">
            <CalendarDays />
            <span>
              <strong>{date(day)}</strong>
              <code>
                {focus != null ? 'PREVIEW' : 'DAY ' + String(day).padStart(3, '0')} ·{' '}
                {playing ? 'RUNNING' : 'PAUSED'}
              </code>
            </span>
          </div>
          <div className="transport">
            <Icon
              icon={playing ? Pause : Play}
              label={playing ? 'Pause' : 'Play'}
              action={togglePlay}
              cls="primary"
            />
            <Icon icon={SkipForward} label="Next day" action={() => advance(1)} />
            <div className="dropdown">
              <button aria-label="Playback speed" onClick={() => toggle('speed')}>
                {speed}×<ChevronDown />
              </button>
              {menu === 'speed' && (
                <div className="menu glass">
                  {[1, 2, 4, 8].map((n) => (
                    <button
                      key={n}
                      onClick={() => {
                        rate(n)
                        drop('')
                      }}
                    >
                      {n}× speed
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="dropdown">
              <Icon icon={FastForward} label="Advance time" action={() => toggle('skip')} />
              {menu === 'skip' && (
                <div className="menu glass">
                  {[7, 30, 90, 180, 365].map((n) => (
                    <button key={n} onClick={() => advance(n)}>
                      +{n} days
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="timeline">
            <div>
              <code>DAY 0</code>
              <code>
                {focus != null
                  ? 'D' + day + ' · ' + number(w.history[day]?.wellbeing ?? 0, 1) + ' wellbeing'
                  : 'DAY ' + w.day}
              </code>
            </div>
            <div className="ruler">
              {w.changes.map((c, i) => (
                <i
                  key={i}
                  style={{ left: (100 * c.day) / (w.day || 1) + '%' }}
                  title={'Policy · Day ' + c.day}
                />
              ))}
              <input
                type="range"
                aria-label="Branch date"
                min={0}
                max={w.day}
                value={day}
                onChange={(e) => {
                  play(false)
                  preview(+e.target.value === w.day ? null : +e.target.value)
                }}
                style={{ '--pos': (day / (w.day || 1)) * 100 + '%' } as React.CSSProperties}
              />
            </div>
          </div>
          {focus != null ? (
            <Icon icon={RotateCcw} label="Return to present" action={() => preview(null)} />
          ) : (
            <Icon icon={History} label="Saved history" action={() => open('worlds')} />
          )}
          <button className="purple branch" onClick={() => open('branch')}>
            <GitBranch />
            <span>{focus != null ? 'Fork day ' + day : 'Branch'}</span>
          </button>
        </footer>
      </div>
      {cine && guide < 0 && (
        <button className="glass exit" onClick={toggleCine}>
          <X />
          Exit
        </button>
      )}
      {page !== 'city' ? <Panels ui={ui} /> : overlay}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
