import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import AppHeader from '../components/AppHeader.tsx'
import UnitsToggle from '../components/UnitsToggle.tsx'
import { getUser, getVehicle, type VehicleDoc } from '../api.ts'
import { analyzeSession, bestLaunchTime, formatSessionDate, launchTime, type SpeedPoint } from '../sessionMath.ts'
import {
  formatDistance,
  formatSpeed,
  formatWeight,
  launchLabel,
  speedUnit,
  speedValue,
  useUnits,
  withCommas,
  type Units,
} from '../units.ts'
import './Home.css'
import './SessionOverview.css'

const CHART_W = 720
const CHART_H = 240
const PAD = { top: 30, right: 16, bottom: 34, left: 44 }

function niceScale(value: number, minMax: number) {
  const step = value <= 120 ? 25 : 50
  const max = Math.max(minMax, Math.ceil(value / step) * step)
  const ticks: number[] = []
  for (let v = 0; v <= max; v += step) ticks.push(v)
  return { max, ticks }
}

type SpeedChartProps = {
  points: SpeedPoint[]
  launch: number | null
  units: Units
}

// Speed over time in the chosen units, with a marker where the run hit 60 mph / 100 km/h
function SpeedChart({ points, launch, units }: SpeedChartProps) {
  const target = units === 'imperial' ? 60 : 100
  const shown = points.map((p) => ({ t: p.t, v: speedValue(p.kmh, units) }))
  const tMax = shown.length ? Math.max(shown[shown.length - 1].t, 0.1) : 1
  const { max: vMax, ticks: yTicks } = niceScale(Math.max(...shown.map((p) => p.v), 0), target)
  const innerW = CHART_W - PAD.left - PAD.right
  const innerH = CHART_H - PAD.top - PAD.bottom
  const x = (t: number) => PAD.left + (t / tMax) * innerW
  const y = (v: number) => PAD.top + innerH - (v / vMax) * innerH

  const line = shown.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const area = `${line} L${x(tMax).toFixed(1)},${y(0)} L${x(0)},${y(0)} Z`
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => tMax * f)
  const unit = speedUnit(units)
  const top = shown.reduce((m, p) => Math.max(m, p.v), 0)

  return (
    <svg
      className="speed-chart"
      viewBox={`0 0 ${CHART_W} ${CHART_H}`}
      role="img"
      aria-label={`Speed over time, reaching ${Math.round(top)} ${unit} after ${tMax.toFixed(1)} seconds`}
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
        {unit}
      </text>
      <path className="chart-area" d={area} />
      <path className="chart-line" d={line} />
      {launch !== null && launch <= tMax && (
        <g>
          <line className="chart-marker-line" x1={x(launch)} x2={x(launch)} y1={y(target)} y2={y(0)} />
          <circle className="chart-marker" cx={x(launch)} cy={y(target)} r={5} />
          <text className="chart-marker-label" x={x(launch) + 10} y={y(target) + 22}>
            {target} {unit} · {launch.toFixed(1)} s
          </text>
        </g>
      )}
    </svg>
  )
}

function SessionOverview() {
  const { vehicleId, sessionId } = useParams()
  const user = getUser()
  const units = useUnits()
  const [doc, setDoc] = useState<VehicleDoc | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!vehicleId) return
    let active = true
    setLoading(true)
    setError('')
    getVehicle(vehicleId)
      .then((data) => {
        if (active) setDoc(data)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load this session.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [vehicleId])

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const backLink = (
    <Link id="backToSessions" to="/home#sessions" className="back-link" state={{ selectedId: vehicleId }}>
      ← Back to recent sessions
    </Link>
  )

  // Only show a session that belongs to one of this user's vehicles
  const session = doc && doc.vehicle.userId === user.id ? doc.sessions?.find((s) => s.id === sessionId) : undefined

  if (loading || !session || !doc) {
    return (
      <div className="home">
        <AppHeader user={user} active="tabSessions" />
        <main className="home-main">
          {backLink}
          {loading ? (
            <p className="garage-status" role="status">
              Loading session…
            </p>
          ) : (
            <div className="session-missing">
              <h1>Session not found</h1>
              <p>{error || 'This run may have been removed, or the link is incomplete.'}</p>
            </div>
          )}
        </main>
      </div>
    )
  }

  const { vehicle } = doc
  const stats = analyzeSession(session, vehicle.weightWithDriver)
  const launch = launchTime(stats, units)
  const best = bestLaunchTime(doc.sessions ?? [], vehicle.weightWithDriver, units)
  const isBest = launch !== null && best !== null && Math.abs(launch - best) < 0.001
  const hasSamples = stats.speed.length >= 2

  const runStats = [
    { id: 'statPower', label: 'Estimated wheel power', value: `${withCommas(stats.peakPowerHp)} hp` },
    { id: 'statTopSpeed', label: 'Top speed', value: formatSpeed(stats.topSpeedKmh, units) },
    { id: 'statDistance', label: 'Distance', value: formatDistance(stats.distanceM, units) },
    { id: 'statDuration', label: 'Duration', value: `${stats.durationS.toFixed(1)} s` },
  ]

  return (
    <div className="home">
      <AppHeader user={user} active="tabSessions" />

      <main className="home-main">
        {backLink}

        <div className="home-heading">
          <div>
            <h1>Session overview</h1>
            <p>
              <strong className="session-vehicle">{vehicle.name}</strong> · {formatSessionDate(session.startedAt)}
              {isBest && <span className="home-pill session-best">Best run</span>}
            </p>
          </div>
          <UnitsToggle />
        </div>

        <section className="accel-card" aria-labelledby="accelTitle">
          <div className="accel-head">
            <div>
              <h2 id="accelTitle">Acceleration</h2>
              <small>Speed over time{stats.fromGps ? ' · GPS' : ''}</small>
            </div>
            <div className="accel-best">
              <strong>{launch !== null ? `${launch.toFixed(1)} s` : '—'}</strong>
              <small>{launchLabel(units)}</small>
            </div>
          </div>

          {hasSamples ? (
            <>
              <SpeedChart points={stats.speed} launch={launch} units={units} />
              <p className="chart-axis-title">Elapsed time (s)</p>
            </>
          ) : (
            <p className="sessions-empty">No sensor samples were saved for this run.</p>
          )}

          <dl className="accel-stats">
            <div>
              <dt>{launchLabel(units)}</dt>
              <dd>{launch !== null ? `${launch.toFixed(1)} s` : 'Not reached'}</dd>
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
              <dd>{formatWeight(vehicle.weightWithDriver, units)}</dd>
            </div>
            <div>
              <dt>Without driver</dt>
              <dd>{formatWeight(vehicle.weightWithoutDriver, units)}</dd>
            </div>
          </dl>
          <p className="panel-note">
            {stats.fromGps
              ? 'Speed and distance come from the GPS recorded on your phone. Power is estimated from the accelerometer and the weight with driver.'
              : 'Speed, power and distance are estimated from the phone’s accelerometer samples and the weight with driver.'}{' '}
            Not a dyno measurement.
          </p>
        </section>
      </main>
    </div>
  )
}

export default SessionOverview
