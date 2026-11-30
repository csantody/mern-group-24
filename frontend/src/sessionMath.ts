import type { Sample, Session } from './api.ts'
import type { Units } from './units.ts'

const GRAVITY = 9.81
const WATTS_PER_HP = 745.7
const KMH_60MPH = 60 / 0.621371

export type SpeedPoint = {
  t: number
  kmh: number
}

export type SessionStats = {
  speed: SpeedPoint[] // speed trace in km/h (GPS when recorded, otherwise estimated)
  fromGps: boolean
  zeroTo100: number | null // seconds to 100 km/h, null if never reached
  zeroTo60: number | null // seconds to 60 mph, null if never reached
  topSpeedKmh: number
  distanceM: number
  peakPowerHp: number
  durationS: number
  peakG: number
  avgG: number
}

function horizontalG(sample: Sample) {
  return Math.hypot(sample.x, sample.y)
}

// First time the trace crosses `target` km/h, interpolated between samples
function timeToSpeed(speed: SpeedPoint[], target: number): number | null {
  for (let i = 1; i < speed.length; i++) {
    const a = speed[i - 1]
    const b = speed[i]
    if (a.kmh < target && b.kmh >= target) {
      return a.t + ((target - a.kmh) / (b.kmh - a.kmh)) * (b.t - a.t)
    }
  }
  return null
}

// Works out speed, distance, launch times and power for one run.
// GPS results saved by the mobile app are used when present; otherwise everything is
// estimated by integrating the accelerometer samples (horizontal g) with the vehicle mass.
export function analyzeSession(session: Session, massKg: number): SessionStats {
  const samples = [...(session.samples ?? [])].sort((a, b) => a.t - b.t)
  const fromGps = samples.filter((s) => typeof s.v === 'number').length >= 2

  const speed: SpeedPoint[] = []
  let v = 0 // m/s
  let distance = 0
  let top = 0
  let peakPower = 0

  samples.forEach((cur, i) => {
    if (i > 0) {
      const prev = samples[i - 1]
      const dt = cur.t - prev.t
      const a = ((horizontalG(prev) + horizontalG(cur)) / 2) * GRAVITY
      let nextV = v + a * dt
      if (fromGps) nextV = typeof cur.v === 'number' ? cur.v / 3.6 : v
      distance += ((v + nextV) / 2) * dt
      v = nextV
      peakPower = Math.max(peakPower, massKg * a * v)
    } else if (fromGps && typeof cur.v === 'number') {
      v = cur.v / 3.6
    }
    top = Math.max(top, v)
    speed.push({ t: cur.t, kmh: v * 3.6 })
  })

  return {
    speed,
    fromGps,
    zeroTo100: session.zeroToHundredS ?? timeToSpeed(speed, 100),
    zeroTo60: session.zeroToSixtyS ?? timeToSpeed(speed, KMH_60MPH),
    topSpeedKmh: session.topSpeedKmh ?? top * 3.6,
    distanceM: session.distanceM ?? distance,
    peakPowerHp: session.peakHp ?? peakPower / WATTS_PER_HP,
    durationS: session.durationS,
    peakG: session.peakG,
    avgG: session.avgG,
  }
}

// Launch time in the chosen units: 0-60 mph (imperial) or 0-100 km/h (metric)
export function launchTime(stats: SessionStats, units: Units) {
  return units === 'imperial' ? stats.zeroTo60 : stats.zeroTo100
}

export function bestLaunchTime(sessions: Session[], massKg: number, units: Units) {
  return sessions.reduce<number | null>((best, s) => {
    const time = launchTime(analyzeSession(s, massKg), units)
    return time !== null && (best === null || time < best) ? time : best
  }, null)
}

export function bestZeroTo100(sessions: Session[], massKg: number) {
  return sessions.reduce<number | null>((best, s) => {
    const time = analyzeSession(s, massKg).zeroTo100
    return time !== null && (best === null || time < best) ? time : best
  }, null)
}

// Newest first
export function sortSessions(sessions: Session[]) {
  return [...sessions].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
}

export function formatSessionDate(iso: string) {
  const date = new Date(iso)
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return `${day} · ${time}`
}
