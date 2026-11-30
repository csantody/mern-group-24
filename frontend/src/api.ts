export type User = {
  id: string
  firstName: string
  lastName: string
  login: string
  email: string
  role: string
}

export type NewUser = {
  firstName: string
  lastName: string
  email: string
  login: string
  password: string
}

async function postJson(path: string, body: object) {
  const res = await fetch('/api' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

async function getJson(path: string) {
  const res = await fetch('/api' + path)
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

export function loginUser(login: string, password: string) {
  return postJson('/login', { login, password })
}

export function registerUser(newUser: NewUser) {
  return postJson('/register', newUser)
}

export function resendVerification(email: string) {
  return postJson('/resend-verification', { email })
}

export function verifyEmail(token: string) {
  return getJson('/verify-email?token=' + encodeURIComponent(token))
}

export function forgotPassword(email: string) {
  return postJson('/forgot-password', { email })
}

export function resetPassword(token: string, newPassword: string) {
  return postJson('/reset-password', { token, newPassword })
}

export function saveUser(user: User) {
  localStorage.setItem('user', JSON.stringify(user))
}

export function getUser(): User | null {
  const saved = localStorage.getItem('user')
  return saved ? JSON.parse(saved) : null
}

export function clearUser() {
  localStorage.removeItem('user')
}

// ------------------------------------------------------------
// Vehicles: /api/vehicles (backend/routes/vehicles.js)
// Same endpoints and shapes the mobile app uses, so both share one garage.
// Everything is stored in metric (kg, km/h, m).
// ------------------------------------------------------------

// The car's details. This is the body for create and update.
export type VehicleInfo = {
  userId: string
  name: string
  weightWithoutDriver: number // kg
  weightWithDriver: number // kg
  photoUrl: string | null
}

// One accelerometer sample. t = seconds since the run started, x/y/z in g.
// v = GPS speed in km/h at that moment (only for runs recorded with GPS).
export type Sample = {
  t: number
  x: number
  y: number
  z: number
  v?: number | null
}

export type Session = {
  id: string
  startedAt: string
  durationS: number
  peakG: number
  avgG: number
  samples: Sample[]
  // Optional GPS results saved by the mobile app (null = not measured)
  topSpeedKmh?: number | null
  distanceM?: number | null
  zeroToHundredS?: number | null
  zeroToSixtyS?: number | null
  peakHp?: number | null
}

// One document in the "vehicles" collection
export type VehicleDoc = {
  _id: string
  vehicle: VehicleInfo
  sessions?: Session[]
}

async function sendJson(method: string, path: string, body?: object) {
  const res = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(
      data.error ||
        (res.status === 429 ? 'Too many requests. Please wait a moment and try again.' : `Server error (${res.status}). Please try again.`),
    )
  }
  return data
}

export async function getVehicles(userId: string): Promise<VehicleDoc[]> {
  return sendJson('GET', '/vehicles?userId=' + encodeURIComponent(userId))
}

export async function getVehicle(id: string): Promise<VehicleDoc> {
  return sendJson('GET', '/vehicles/' + encodeURIComponent(id))
}

export async function createVehicle(info: VehicleInfo): Promise<VehicleDoc> {
  return sendJson('POST', '/vehicles', { vehicle: info })
}

export async function updateVehicle(id: string, info: VehicleInfo): Promise<VehicleDoc> {
  return sendJson('PUT', '/vehicles/' + encodeURIComponent(id), { vehicle: info })
}

export async function deleteVehicle(id: string): Promise<void> {
  await sendJson('DELETE', '/vehicles/' + encodeURIComponent(id))
}