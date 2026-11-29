import { Link, Navigate, useParams } from 'react-router-dom'
import AppHeader from '../components/AppHeader.tsx'
import { getUser } from '../api.ts'
import { findSession } from '../sampleData.ts'
import { analyzeSession, bestZeroTo100, formatSessionDate, type SpeedPoint } from '../sessionMath.ts'
import './Home.css'
import './SessionOverview.css'

const CHART_W = 720
const CHART_H = 240
const PAD = { top: 30, right: 16, bottom: 34, left: 44 }

function niceScale(value: number) {
  const step = value <= 120 ? 25 : 50
  const max = Math.max(100, Math.ceil(value / step) * step)
  const ticks: number[] = []
  for (let v = 0; v <= max; v += step) ticks.push(v)
  return { max, ticks }
}

function SpeedChart({ points, zeroTo100 }: { points: SpeedPoint[]; zeroTo100: number | null }) {
  const tMax = points.length ? points[points.length - 1].t : 1
  const { max: vMax, ticks: yTicks } = niceScale(Math.max(...points.map((p) => p.kmh), 0))
  const innerW = CHART_W - PAD.left - PAD.right
  const innerH = CHART_H - PAD.top - PAD.bottom
  const x = (t: number) => PAD.left + (t / tMax) * innerW
  const y = (kmh: number) => PAD.top + innerH - (kmh / vMax) * innerH

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)},${y(p.kmh).toFixed(1)}`).join(' ')
  const area = `${line} L${x(tMax).toFixed(1)},${y(0)} L${x(0)},${y(0)} Z`
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => tMax * f)

  return (
    <svg
      className="speed-chart"
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      role="img"
      aria-label={`Speed over time, reaching ${Math.round(points[points.length - 1]?.kmh ?? 0)} km/h after ${tMax.toFixed(1)} seconds`}
    >
      {yTicks.map((v) => (
        <g key={`y${v}`}>
          <line className="chart-grid" x1={PAD.left} x2={CHART_W - PAD.right} y1={y(v)} y2={y(v)} />
          <text className="chart-label" x={PAD.left - 10} y={y(v) + 4} textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <text key={`x${t}`} className="chart-label" x={x(t)} y={CHART_H - 12} textAnchor="middle">
          {t.toFixed(1)}
        </text>
      ))}
      <text className="chart-label" x={PAD.left - 10} y={12} textAnchor="end">
        km/h
      </text>
      <path className="chart-area" d={area} />
      <path className="chart-line" d={line} />
      {zeroTo100 !== null && (
        <g>
          <line className="chart-marker-line" x1={x(zeroTo100)} x2={x(zeroTo100)} y1={y(100)} y2={y(0)} />
          <circle className="chart-marker" cx={x(zeroTo100)} cy={y(100)} r={5} />
          <text className="chart-marker-label" x={x(zeroTo100) + 10} y={y(100) + 22}>
            100 km/h · {zeroTo100.toFixed(1)} s
          </text>
        </g>
      )}
    </svg>
  )
}

function SessionOverview() {
  const { vehicleId, sessionId } = useParams()
  const user = getUser()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const found = findSession(vehicleId, sessionId)

  if (!found) {
    return (
      <div className="home">
        <AppHeader user={user} active="tabSessions" />
        <main className="home-main">
          <Link id="backToSessions" to="/home#sessions" className="back-link">
            ← Back to recent sessions
          </Link>
          <div className="session-missing">
            <h1>Session not found</h1>
            <p>This run may have been removed, or the link is incomplete.</p>
          </div>
        </main>
      </div>
    )
  }

  const { vehicle, session } = found
  const stats = analyzeSession(session, vehicle.withDriver)
  const best = bestZeroTo100(vehicle.sessions, vehicle.withDriver)
  const isBest = stats.zeroTo100 !== null && best !== null && Math.abs(stats.zeroTo100 - best) < 0.001

  const runStats = [
    { id: 'statPower', label: 'Estimated wheel power', value: `${Math.round(stats.peakPowerHp)} hp` },
    { id: 'statTopSpeed', label: 'Top speed', value: `${Math.round(stats.topSpeedKmh)} km/h` },
    { id: 'statDistance', label: 'Distance', value: `${Math.round(stats.distanceM)} m` },
    { id: 'statDuration', label: 'Duration', value: `${stats.durationS.toFixed(1)} s` },
  ]

  return (
    <div className="home">
      <AppHeader user={user} active="tabSessions" />

      <main className="home-main">
        <Link id="backToSessions" to="/home#sessions" className="back-link">
          ← Back to recent sessions
        </Link>

        <div className="home-heading">
          <div>
            <h1>Session overview</h1>
            <p>
              <strong className="session-vehicle">{vehicle.name}</strong> · {formatSessionDate(session.startedAt)}
            </p>
          </div>
          <span className="home-pill">{isBest ? 'Best run' : 'Saved session'}</span>
        </div>

        <section className="accel-card" aria-labelledby="accelTitle">
          <div className="accel-head">
            <div>
              <h2 id="accelTitle">Acceleration</h2>
              <small>Speed over time</small>
            </div>
            <div className="accel-best">
              <strong>{stats.zeroTo100 !== null ? `${stats.zeroTo100.toFixed(1)} s` : '—'}</strong>
              <small>0-100 km/h</small>
            </div>
          </div>

          <SpeedChart points={stats.speed} zeroTo100={stats.zeroTo100} />
          <p className="chart-axis-title">Elapsed time (s)</p>

          <dl className="accel-stats">
            <div>
              <dt>0-100 km/h</dt>
              <dd>{stats.zeroTo100 !== null ? `${stats.zeroTo100.toFixed(1)} s` : 'Not reached'}</dd>
            </div>
            <div>
              <dt>Peak g</dt>
              <dd>{stats.peakG.toFixed(2)} g</dd>
            </div>
            <div>
              <dt>Average g</dt>
              <dd>{stats.avgG.toFixed(2)} g</dd>
            </div>
          </dl>
        </section>

        <section className="run-section" aria-labelledby="runStatsTitle">
          <h2 id="runStatsTitle">Run statistics</h2>
          <div className="run-grid">
            {runStats.map((stat) => (
              <div key={stat.id} id={stat.id} className="run-tile">
                <small>{stat.label}</small>
                <strong>{stat.value}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="run-section" aria-labelledby="setupTitle">
          <div className="section-head">
            <h2 id="setupTitle">Vehicle setup</h2>
            <small>{vehicle.name}</small>
          </div>
          <dl className="setup-grid">
            <div>
              <dt>With driver</dt>
              <dd>{vehicle.withDriver.toLocaleString('en-US')} kg</dd>
            </div>
            <div>
              <dt>Without driver</dt>
              <dd>{vehicle.withoutDriver.toLocaleString('en-US')} kg</dd>
            </div>
          </dl>
          <p className="panel-note">
            Speed, power and distance are estimated from the phone&rsquo;s accelerometer samples and the weight with
            driver. Illustrative session, not a dyno measurement.
          </p>
        </section>
      </main>
    </div>
  )
}

export default SessionOverview
