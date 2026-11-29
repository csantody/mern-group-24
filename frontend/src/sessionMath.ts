import type { Sample, Session } from './sampleData.ts'

const GRAVITY = 9.81
const KMH_100 = 100 / 3.6
const WATTS_PER_HP = 745.7

export type SpeedPoint = {
  t: number
  kmh: number
}

export type SessionStats = {
  speed: SpeedPoint[]
  zeroTo100: number | null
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

export function analyzeSession(session: Session, massKg: number): SessionStats {
  const samples = [...session.samples].sort((a, b) => a.t - b.t)
  const speed: SpeedPoint[] = []
  let v = 0
  let distance = 0
  let top = 0
  let peakPower = 0
  let zeroTo100: number | null = null

  samples.forEach((cur, i) => {
    if (i > 0) {
      const prev = samples[i - 1]
      const dt = cur.t - prev.t
      const a = ((horizontalG(prev) + horizontalG(cur)) / 2) * GRAVITY
      const nextV = v + a * dt
      distance += ((v + nextV) / 2) * dt
      if (zeroTo100 === null && nextV >= KMH_100 && nextV > v) {
        zeroTo100 = prev.t + ((KMH_100 - v) / (nextV - v)) * dt
      }
      v = nextV
      peakPower = Math.max(peakPower, massKg * a * v)
    }
    top = Math.max(top, v)
    speed.push({ t: cur.t, kmh: v * 3.6 })
  })

  return {
    speed,
    zeroTo100,
    topSpeedKmh: top * 3.6,
    distanceM: distance,
    peakPowerHp: peakPower / WATTS_PER_HP,
    durationS: session.durationS,
    peakG: session.peakG,
    avgG: session.avgG,
  }
}

export function bestZeroTo100(sessions: Session[], massKg: number) {
  return sessions.reduce<number | null>((best, s) => {
    const time = analyzeSession(s, massKg).zeroTo100
    return time !== null && (best === null || time < best) ? time : best
  }, null)
}

export function formatSessionDate(iso: string) {
  const date = new Date(iso)
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return `${day} · ${time}`
}
