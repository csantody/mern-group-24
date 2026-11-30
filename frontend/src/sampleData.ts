export type BodyStyle = 'hatch' | 'roadster'

export type Sample = {
  t: number
  x: number
  y: number
  z: number
}

export type Session = {
  id: string
  startedAt: string
  durationS: number
  peakG: number
  avgG: number
  samples: Sample[]
}

export type Vehicle = {
  id: string
  name: string
  withDriver: number
  withoutDriver: number
  body: BodyStyle
  sessions: Session[]
}

const RATE_HZ = 20

function round(value: number, places = 3) {
  const f = 10 ** places
  return Math.round(value * f) / f
}

function makeSession(id: string, startedAt: string, peak: number, tau: number, durationS: number): Session {
  const samples: Sample[] = []
  for (let i = 0; i <= Math.round(durationS * RATE_HZ); i++) {
    const t = i / RATE_HZ
    const ramp = 1 - Math.exp(-t / 0.35)
    const wobble = 0.02 * Math.sin(t * 9) + 0.01 * Math.sin(t * 23)
    const x = Math.max(0, peak * ramp * Math.exp(-t / tau) + wobble)
    samples.push({ t: round(t, 2), x: round(x), y: round(0.015 * Math.sin(t * 5)), z: 1 })
  }
  const magnitudes = samples.map((s) => Math.hypot(s.x, s.y))
  const peakG = round(Math.max(...magnitudes), 2)
  const avgG = round(magnitudes.reduce((sum, g) => sum + g, 0) / magnitudes.length, 2)
  return { id, startedAt, durationS, peakG, avgG, samples }
}

export const sampleVehicles: Vehicle[] = [
  {
    id: 'gti',
    name: 'Daily GTI',
    withDriver: 1450,
    withoutDriver: 1375,
    body: 'hatch',
    sessions: [
      makeSession('s1', '2026-10-26T16:42:00-04:00', 0.66, 9.5, 12),
      makeSession('s2', '2026-10-24T09:18:00-04:00', 0.63, 9.2, 12),
      makeSession('s3', '2026-10-19T18:05:00-04:00', 0.6, 9, 12),
    ],
  },
  {
    id: 'mx5',
    name: 'Weekend MX-5',
    withDriver: 1135,
    withoutDriver: 1060,
    body: 'roadster',
    sessions: [makeSession('s4', '2026-10-22T11:30:00-04:00', 0.72, 8, 10)],
  },
]

export function findSession(vehicleId: string | undefined, sessionId: string | undefined) {
  const vehicle = sampleVehicles.find((v) => v.id === vehicleId)
  const session = vehicle?.sessions.find((s) => s.id === sessionId)
  return vehicle && session ? { vehicle, session } : null
}
