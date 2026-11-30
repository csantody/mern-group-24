import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';

// APIClient: every request to Jasmine's Express API goes through here.
export const API_BASE_URL = 'https://accelly.helpoasis.org/api';

export type ApiResult<T> = {
  ok: boolean;
  status: number;
  data: T & { error?: string };
};

async function request<T>(method: string, path: string, body?: object): Promise<ApiResult<T>> {
  const res = await fetch(API_BASE_URL + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  // Some error responses (like 404) are HTML, not JSON, so don't crash on them
  const data = await res.json().catch(() => ({}));
  // Give non-JSON errors a readable message instead of a generic fallback
  if (!res.ok && !data.error) {
    data.error =
      res.status === 404
        ? 'This feature isn’t available on the server yet (404). The backend may need to be redeployed.'
        : res.status === 429
          ? 'Too many attempts. Please wait a few minutes and try again.'
          : `Server error (${res.status}). Please try again.`;
  }
  return { ok: res.ok, status: res.status, data };
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: object) => request<T>('POST', path, body),
  put: <T>(path: string, body: object) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

// Auth: /api/login, /api/register, /api/forgot-password, /api/resend-verification

// An error that keeps the HTTP status, so screens can react to specific cases
// (e.g. 403 = email not verified yet on login)
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// Matches the "user" object returned by POST /api/login
export type User = {
  id: string;
  firstName: string;
  lastName: string;
  login: string;
  email: string;
  role: string;
};

// Matches the body POST /api/register expects
export type NewUser = {
  firstName: string;
  lastName: string;
  login: string;
  email: string;
  password: string;
};

export async function login(username: string, password: string): Promise<User> {
  const res = await api.post<{ message: string; user: User }>('/login', { login: username, password });
  if (!res.ok) throw new ApiError(res.data.error ?? 'Login failed', res.status);
  return res.data.user;
}

// Returns the server's message, e.g. "Account created. Check your email to verify your account."
// New accounts must verify their email before they can log in.
export async function register(newUser: NewUser): Promise<string> {
  const res = await api.post<{ message: string; userId: string }>('/register', newUser);
  if (!res.ok) throw new ApiError(res.data.error ?? 'Registration failed', res.status);
  return res.data.message;
}

// Emails a password reset link (the reset itself happens on the web page in that email)
export async function forgotPassword(email: string): Promise<string> {
  const res = await api.post<{ message: string }>('/forgot-password', { email });
  if (!res.ok) throw new ApiError(res.data.error ?? 'Could not send reset email', res.status);
  return res.data.message;
}

// Emails a new verification link
export async function resendVerification(email: string): Promise<string> {
  const res = await api.post<{ message: string }>('/resend-verification', { email });
  if (!res.ok) throw new ApiError(res.data.error ?? 'Could not send verification email', res.status);
  return res.data.message;
}

// Signed-in user (saved on the phone; no token from the API yet)
const KEY = 'accelly.user';
let current: User | null = null;

// persist = "Remember me". If off, the user only lasts until the app closes.
export async function saveUser(user: User, persist: boolean) {
  current = user;
  if (persist) await SecureStore.setItemAsync(KEY, JSON.stringify(user));
  else await SecureStore.deleteItemAsync(KEY);
}

export async function loadUser(): Promise<User | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  current = raw ? JSON.parse(raw) : null;
  return current;
}

export function getUser() {
  return current;
}

export async function clearUser() {
  current = null;
  await SecureStore.deleteItemAsync(KEY);
}

// Sensor data
// v = GPS speed in km/h at that moment (only when GPS has a fix)
export type SensorReading = { timestamp: number; x: number; y: number; z: number; v?: number };

// Vehicles: /api/vehicles (Jasmine's backend/routes/vehicles.js)

// The car's details. This is the body for create and update.
export type VehicleInfo = {
  userId: string;
  name: string;
  weightWithoutDriver: number; // kg
  weightWithDriver: number; // kg
  photoUrl: string | null;
};

// One sample as the API stores it. t = seconds since the run started.
export type ApiSample = { t: number; x: number; y: number; z: number; v?: number };

export type Session = {
  id: string; // created by the server
  startedAt: string; // ISO timestamp, e.g. "2026-11-16T21:05:00.000Z"
  durationS: number;
  peakG: number;
  avgG: number;
  samples: ApiSample[];
  // GPS results. Sent by the app; saved once the backend accepts these fields (null = not measured)
  topSpeedKmh?: number | null;
  distanceM?: number | null;
  zeroToHundredS?: number | null; // null if the run never reached 100 km/h from a stop
  zeroToSixtyS?: number | null; // 0–60 mph (96.56 km/h), null if not reached
  peakHp?: number | null; // estimated wheel hp = mass × acceleration × speed
};

// One document in the "vehicles" collection
export type VehicleDoc = {
  _id: string;
  vehicle: VehicleInfo;
  sessions: Session[];
};

// Throws the server's error message if the request failed, otherwise returns the data
function unwrap<T>(res: ApiResult<T>, fallback: string): T {
  if (!res.ok) throw new Error(res.data.error ?? fallback);
  return res.data;
}

export async function getVehicles(userId: string) {
  return unwrap(await api.get<VehicleDoc[]>(`/vehicles?userId=${encodeURIComponent(userId)}`), 'Could not load vehicles');
}

export async function getVehicle(id: string) {
  return unwrap(await api.get<VehicleDoc>(`/vehicles/${id}`), 'Could not load vehicle');
}

export async function createVehicle(info: VehicleInfo) {
  return unwrap(await api.post<VehicleDoc>('/vehicles', { vehicle: info }), 'Could not save vehicle');
}

export async function updateVehicle(id: string, info: VehicleInfo) {
  return unwrap(await api.put<VehicleDoc>(`/vehicles/${id}`, { vehicle: info }), 'Could not save vehicle');
}

export async function deleteVehicle(id: string) {
  unwrap(await api.delete<{ message: string }>(`/vehicles/${id}`), 'Could not delete vehicle');
}

// The API rejects sessions with more than 1000 samples
export const MAX_SAMPLES = 1000;

// Convert recorded readings to the API format: absolute ms → seconds since start.
// If there are too many, keep every Nth one so the whole run still fits.
const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

export function toApiSamples(readings: SensorReading[]): ApiSample[] {
  if (readings.length === 0) return [];
  const t0 = readings[0].timestamp;
  const step = Math.max(1, readings.length / MAX_SAMPLES);
  const out: ApiSample[] = [];
  for (let i = 0; i < readings.length && out.length < MAX_SAMPLES; i += step) {
    const r = readings[Math.floor(i)];
    // Rounded (ms for t, 0.0001 g for x/y/z) to keep the request well under Express's 100 KB body limit
    out.push({
      t: round((r.timestamp - t0) / 1000, 3),
      x: round(r.x, 4),
      y: round(r.y, 4),
      z: round(r.z, 4),
      ...(r.v !== undefined && { v: round(r.v, 1) }),
    });
  }
  return out;
}

export async function saveSession(vehicleId: string, session: Omit<Session, 'id'>) {
  const res = await api.post<{ message: string; session: Session }>(`/vehicles/${vehicleId}/sessions`, session);
  return unwrap(res, 'Could not save session').session;
}

// ============================================================
// Units: everything is stored in metric (km/h, kg, m); only the display converts.
// Default is imperial (mph, lb, ft/mi). Saved on the phone, changed in Settings.
// ============================================================
export type Units = 'imperial' | 'metric';
const UNITS_KEY = 'accelly.units';
let units: Units = 'imperial';

export async function loadUnits(): Promise<Units> {
  const saved = await SecureStore.getItemAsync(UNITS_KEY);
  if (saved === 'imperial' || saved === 'metric') units = saved;
  return units;
}

export async function setUnits(u: Units) {
  units = u;
  await SecureStore.setItemAsync(UNITS_KEY, u);
}

// Current units, refreshed whenever the screen comes into view (so a change in Settings shows everywhere)
export function useUnits(): Units {
  const [u, setU] = useState<Units>(units);
  useFocusEffect(useCallback(() => setU(units), []));
  return u;
}

const KMH_TO_MPH = 0.621371;
const KG_TO_LB = 2.20462;
const M_TO_FT = 3.28084;
const withCommas = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// km/h → number in the chosen units (for charts)
export const speedValue = (kmh: number, u: Units) => (u === 'imperial' ? kmh * KMH_TO_MPH : kmh);
export const speedUnit = (u: Units) => (u === 'imperial' ? 'mph' : 'km/h');
// 120 → "75 mph" / "120 km/h"
export const formatSpeed = (kmh: number, u: Units) => `${Math.round(speedValue(kmh, u))} ${speedUnit(u)}`;

// 420 → "1,378 ft" / "420 m"; long runs → "0.62 mi" / "1.20 km"
export function formatDistance(m: number, u: Units) {
  if (u === 'imperial') {
    const ft = m * M_TO_FT;
    return ft < 1000 ? `${withCommas(ft)} ft` : `${(m / 1609.344).toFixed(2)} mi`;
  }
  return m < 1000 ? `${withCommas(m)} m` : `${(m / 1000).toFixed(2)} km`;
}

// Weights: 1375 kg → "3,031 lb" / "1,375 kg"
export const weightUnit = (u: Units) => (u === 'imperial' ? 'lb' : 'kg');
export const kgToDisplay = (kg: number, u: Units) => (u === 'imperial' ? kg * KG_TO_LB : kg);
export const displayToKg = (value: number, u: Units) => (u === 'imperial' ? value / KG_TO_LB : value);
export const formatWeight = (kg: number, u: Units) => `${withCommas(kgToDisplay(kg, u))} ${weightUnit(u)}`;

// Launch time label: 0–60 mph (imperial) or 0–100 km/h (metric)
export const launchLabel = (u: Units) => (u === 'imperial' ? '0–60 mph' : '0–100 km/h');

// "2026-11-16T21:05:00.000Z" → "Nov 16 · 4:05 PM" in the phone's time zone
export function formatSessionDate(iso: string) {
  const d = new Date(iso);
  const date = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${date} · ${time}`;
}

// Loads the signed-in user's vehicles, and reloads every time the screen comes into view
// (so a car added or edited on another screen shows up on return). Used by Home and Garage.
export function useVehicles() {
  const user = getUser();
  const [vehicles, setVehicles] = useState<VehicleDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setLoading(false);
        return;
      }
      let active = true; // becomes false if you leave the screen before the request finishes
      setError('');
      getVehicles(user.id)
        .then((docs) => {
          if (active) setVehicles(docs);
        })
        .catch((e) => {
          if (active) setError(e instanceof Error ? e.message : 'Could not load vehicles');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [user?.id]),
  );

  return { vehicles, loading, error };
}

// ============================================================
// Session math, same formulas as the web app (frontend/src/sessionMath.ts) so both show
// the same 0–60 / estimated wheel hp for a session
// ============================================================
const GRAVITY = 9.81;
const WATTS_PER_HP = 745.7;
const KMH_60MPH = 60 / 0.621371;

export type SpeedPoint = { t: number; kmh: number };

export type SessionStats = {
  speed: SpeedPoint[]; // speed trace in km/h (GPS when recorded, otherwise estimated)
  fromGps: boolean;
  zeroTo100: number | null; // seconds to 100 km/h, null if never reached
  zeroTo60: number | null; // seconds to 60 mph, null if never reached
  topSpeedKmh: number;
  distanceM: number;
  peakPowerHp: number;
};

// First time the trace crosses `target` km/h, interpolated between samples
function timeToSpeed(speed: SpeedPoint[], target: number): number | null {
  for (let i = 1; i < speed.length; i++) {
    const a = speed[i - 1];
    const b = speed[i];
    if (a.kmh < target && b.kmh >= target) return a.t + ((target - a.kmh) / (b.kmh - a.kmh)) * (b.t - a.t);
  }
  return null;
}

// Speed, distance, launch times and power for one run. GPS results saved with the session are
// used when present; otherwise everything is estimated from the accelerometer and vehicle mass.
export function analyzeSession(session: Session, massKg: number): SessionStats {
  const samples = [...(session.samples ?? [])].sort((a, b) => a.t - b.t);
  const fromGps = samples.filter((s) => typeof s.v === 'number').length >= 2;
  const horizontalG = (s: ApiSample) => Math.hypot(s.x, s.y);

  const speed: SpeedPoint[] = [];
  let v = 0; // m/s
  let distance = 0;
  let top = 0;
  let peakPower = 0;

  samples.forEach((cur, i) => {
    if (i > 0) {
      const prev = samples[i - 1];
      const dt = cur.t - prev.t;
      const a = ((horizontalG(prev) + horizontalG(cur)) / 2) * GRAVITY;
      let nextV = v + a * dt;
      if (fromGps) nextV = typeof cur.v === 'number' ? cur.v / 3.6 : v;
      distance += ((v + nextV) / 2) * dt;
      v = nextV;
      peakPower = Math.max(peakPower, massKg * a * v);
    } else if (fromGps && typeof cur.v === 'number') {
      v = cur.v / 3.6;
    }
    top = Math.max(top, v);
    speed.push({ t: cur.t, kmh: v * 3.6 });
  });

  return {
    speed,
    fromGps,
    zeroTo100: session.zeroToHundredS ?? timeToSpeed(speed, 100),
    zeroTo60: session.zeroToSixtyS ?? timeToSpeed(speed, KMH_60MPH),
    topSpeedKmh: session.topSpeedKmh ?? top * 3.6,
    distanceM: session.distanceM ?? distance,
    peakPowerHp: session.peakHp ?? peakPower / WATTS_PER_HP,
  };
}

// Launch time in the chosen units: 0–60 mph (imperial) or 0–100 km/h (metric)
export const launchTime = (stats: SessionStats, u: Units) => (u === 'imperial' ? stats.zeroTo60 : stats.zeroTo100);
export const formatLaunch = (t: number | null) => (t !== null ? `${t.toFixed(1)} s` : '—');
