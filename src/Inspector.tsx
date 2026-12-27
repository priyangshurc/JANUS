import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Building2,
  ChevronRight,
  Coins,
  GitCompareArrows,
  HeartPulse,
  History,
  House,
  LocateFixed,
  PanelRightClose,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react'
import { end } from './lab'
import { fmt, money, number, type Metric } from './data'
import { Icon, Rows, Spark, type UI } from './ui'
type Props = {
  ui: UI
  mode: 'person' | 'place' | 'pulse'
  hide: () => void
  close: () => void
  follow: boolean
  toggle: () => void
}
export function Inspector({ ui, mode, hide, close, follow, toggle }: Props) {
  const { w, open, person, place } = ui,
    c = w.citizens[ui.citizen],
    build = w.buildings[ui.building],
    m = end(w)
  const members =
    mode === 'place' ? w.citizens.filter((c) => c.home === build.id || c.work === build.id) : []
  const events = mode === 'place' ? w.events.filter((e) => e.building === build.id) : []
  const metrics: [Metric, string, LucideIcon, string][] = [
    ['savings', 'Avg. savings', Coins, '#58e1ff'],
    ['unemployment', 'Unemployment', BriefcaseBusiness, '#ffb36c'],
    ['wellbeing', 'Wellbeing', HeartPulse, '#59e0b1'],
  ]
  return (
    <aside className={'inspector glass ' + mode} aria-label="Inspector">
      <div className="insHead">
        <div>
          {mode === 'pulse' ? <Activity /> : mode === 'person' ? <UsersRound /> : <Building2 />}
          {mode === 'pulse'
            ? 'City pulse'
            : mode === 'person'
              ? 'Citizen #' + c.id
              : 'Building #' + build.id}
        </div>
        <Icon
          icon={mode === 'pulse' ? PanelRightClose : X}
          label={mode === 'pulse' ? 'Hide inspector' : 'Close details'}
          action={mode === 'pulse' ? hide : close}
        />
      </div>
      {mode === 'pulse' ? (
        <>
          <button className="measure" onClick={() => open('people')}>
            <span>
              <em>
                <UsersRound />
                Population
              </em>
              <b>{number(w.citizens.length)}</b>
            </span>
            <span className="fixed">RESIDENTS</span>
          </button>
          {metrics.map(([k, label, I, color]) => (
            <button
              className="measure"
              key={k}
              onClick={() => {
                ui.setMetric(k)
                open('analytics')
              }}
            >
              <span>
                <em>
                  <I />
                  {label}
                </em>
                <b>
                  {fmt(k, m[k])}
                  {k === 'wellbeing' && <i> / 100</i>}
                </b>
              </span>
              <Spark color={color} values={w.history.slice(-45).map((x) => x[k])} />
            </button>
          ))}
          <button className="more" onClick={() => open('analytics')}>
            View analytics
            <ArrowUpRight />
          </button>
          <div className="feedHead">
            <span>
              <History />
              Recent events
            </span>
            <button onClick={() => open('events')}>
              View all
              <ChevronRight />
            </button>
          </div>
          <div className="events">
            {w.events
              .slice(-3)
              .reverse()
              .map((e) => (
                <button
                  key={e.id}
                  onClick={() => {
                    open('events')
                    ui.setEvent(e.id)
                  }}
                >
                  <i
                    style={{
                      background: e.parents.length
                        ? '#ffb569'
                        : e.title.includes('policy')
                          ? '#b495ff'
                          : '#57e6ff',
                    }}
                  />
                  <span>{e.title}</span>
                  <code>D{e.day}</code>
                </button>
              ))}
          </div>
        </>
      ) : mode === 'person' ? (
        <div className="inside">
          <div className="identity">
            <b>
              {c.name
                .split(' ')
                .map((s) => s[0])
                .join('')}
            </b>
            <div>
              <h3>{c.name}</h3>
              <em>
                Age {c.age} ·{' '}
                {c.work == null
                  ? 'Looking for work'
                  : c.mode === 'Home'
                    ? 'Working from home'
                    : 'Employed'}
              </em>
            </div>
          </div>
          <button className="entry" onClick={() => place(c.home, true)}>
            <House />
            {w.buildings[c.home].name}
            <ChevronRight />
          </button>
          {c.work != null && (
            <button className="entry" onClick={() => place(c.work!, true)}>
              <BriefcaseBusiness />
              {w.buildings[c.work].name}
              <ChevronRight />
            </button>
          )}
          <Rows
            rows={[
              [c.mode, c.commute + ' min / day'],
              ['Return trip', money(c.transportCost, 2)],
              ['Daily gross pay', money(c.income, 2)],
              ['Savings', money(c.savings, 2)],
              ['Happiness', c.happiness + ' / 100'],
            ]}
          />
          <button className={'full ' + (follow ? 'highlight' : '')} onClick={toggle}>
            <LocateFixed />
            {follow ? 'Stop following' : 'Follow citizen'}
          </button>
          <button className="more" onClick={() => open('compare')}>
            <GitCompareArrows />
            Compare lives
            <ArrowRight />
          </button>
          <h3>Life story</h3>
          {c.story.map((s, i) => (
            <p className="story" key={i}>
              <code>D{s.day}</code>
              {s.text}
            </p>
          ))}
        </div>
      ) : (
        <div className="inside">
          <h3>{build.name}</h3>
          <p>
            {build.district} · {build.type}
          </p>
          <Rows
            rows={[
              [
                build.type === 'Residential' ? 'Residents' : 'Jobs',
                build.occupants + ' / ' + build.capacity,
              ],
              ['Daily revenue', money(build.revenue, 2)],
              ['Daily profit', money(build.profit, 2)],
              ['Vehicle equivalents', number(build.traffic, 1)],
            ]}
          />
          <button className="full" onClick={() => ui.city?.camera('focus', build.id)}>
            <LocateFixed />
            Focus building
          </button>
          {events.length > 0 && (
            <button
              className="more"
              onClick={() => {
                open('events')
                ui.setEvent(events.at(-1)!.id)
              }}
            >
              Investigate last event
              <ArrowRight />
            </button>
          )}
          <h3>{members.length} linked citizens</h3>
          {members.map((x) => (
            <button className="entry" key={x.id} onClick={() => person(x.id)}>
              {x.name}
              <em>#{x.id}</em>
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
    </aside>
  )
}
