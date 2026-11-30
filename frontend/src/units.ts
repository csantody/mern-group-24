import { useSyncExternalStore } from 'react'

// Units: everything is stored in metric (km/h, kg, m); only the display converts.
// Matches the mobile app: default is imperial (mph, lb, ft/mi), same conversion factors.
// The choice is saved in this browser.

export type Units = 'imperial' | 'metric'

const UNITS_KEY = 'accelly.units'
const CHANGE_EVENT = 'accelly-units-change'

function readUnits(): Units {
  try {
    const saved = localStorage.getItem(UNITS_KEY)
    if (saved === 'imperial' || saved === 'metric') return saved
  } catch {
    // Storage unavailable (private mode etc.): fall back to the default
  }
  return 'imperial'
}

let current: Units = readUnits()

export function setUnits(units: Units) {
  current = units
  try {
    localStorage.setItem(UNITS_KEY, units)
  } catch {
    // Still works for this visit even if it can't be saved
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

function subscribe(onChange: () => void) {
  // Also pick up a change made in another tab
  const onStorage = (e: StorageEvent) => {
    if (e.key === UNITS_KEY) {
      current = readUnits()
      onChange()
    }
  }
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

// Current units; every component using this re-renders when the setting changes
export function useUnits(): Units {
  return useSyncExternalStore(subscribe, () => current)
}

const KMH_TO_MPH = 0.621371
const KG_TO_LB = 2.20462
const M_TO_FT = 3.28084

export const withCommas = (n: number) => Math.round(n).toLocaleString('en-US')

// Speed: km/h -> number in the chosen units
export const speedValue = (kmh: number, u: Units) => (u === 'imperial' ? kmh * KMH_TO_MPH : kmh)
export const speedUnit = (u: Units) => (u === 'imperial' ? 'mph' : 'km/h')
export const formatSpeed = (kmh: number, u: Units) => `${Math.round(speedValue(kmh, u))} ${speedUnit(u)}`

// Distance: 420 m -> "1,378 ft" / "420 m"; long runs -> "0.62 mi" / "1.20 km"
export function formatDistance(m: number, u: Units) {
  if (u === 'imperial') {
    const ft = m * M_TO_FT
    return ft < 1000 ? `${withCommas(ft)} ft` : `${(m / 1609.344).toFixed(2)} mi`
  }
  return m < 1000 ? `${withCommas(m)} m` : `${(m / 1000).toFixed(2)} km`
}

// Weight: 1375 kg -> "3,031 lb" / "1,375 kg"
export const weightUnit = (u: Units) => (u === 'imperial' ? 'lb' : 'kg')
export const kgToDisplay = (kg: number, u: Units) => (u === 'imperial' ? kg * KG_TO_LB : kg)
export const displayToKg = (value: number, u: Units) => (u === 'imperial' ? value / KG_TO_LB : value)
export const formatWeight = (kg: number, u: Units) => `${withCommas(kgToDisplay(kg, u))} ${weightUnit(u)}`

// Launch time: 0-60 mph (imperial) or 0-100 km/h (metric)
export const launchLabel = (u: Units) => (u === 'imperial' ? '0-60 mph' : '0-100 km/h')
