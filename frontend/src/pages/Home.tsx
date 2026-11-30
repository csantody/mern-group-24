import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import AppHeader from '../components/AppHeader.tsx'
import UnitsToggle from '../components/UnitsToggle.tsx'
import {
  createVehicle,
  deleteVehicle,
  getUser,
  getVehicles,
  updateVehicle,
  type VehicleDoc,
  type VehicleInfo,
} from '../api.ts'
import { analyzeSession, formatSessionDate, launchTime, sortSessions } from '../sessionMath.ts'
import { displayToKg, formatWeight, kgToDisplay, launchLabel, useUnits, weightUnit, withCommas } from '../units.ts'
import './Home.css'

type VehicleForm = {
  name: string
  withDriver: string
  withoutDriver: string
}

const emptyForm: VehicleForm = { name: '', withDriver: '', withoutDriver: '' }

function CarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 11l1.6-4.2A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.3L19 11m-14 0h14m-14 0a2 2 0 0 0-2 2v3h18v-3a2 2 0 0 0-2-2M6 16v2m12-2v2M7 13.5h1m8 0h1"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CarArt() {
  const shell =
    'M18,70 C18,60 24,55 36,53 L70,48 L98,26 C102,23 107,22 112,22 L168,22 C176,22 181,25 184,32 L194,52 C200,54 204,58 204,64 L204,74 C204,77 202,79 199,79 L22,79 C19,79 18,77 18,74 Z'
  const glass =
    'M84,48 L103,30 C106,28 109,27 112,27 L138,27 L138,48 Z M144,27 L166,27 C171,27 175,29 177,33 L184,48 L144,48 Z'
  return (
    <svg className="car-art" viewBox="0 0 224 100" aria-hidden="true">
      <ellipse cx="112" cy="90" rx="96" ry="6" fill="rgba(0,0,0,0.28)" />
      <path d={shell} fill="#d7dde6" />
      <path d={shell} fill="url(#carShade)" />
      <path d={glass} fill="#33475f" />
      <path d="M24,66 L200,66" stroke="#aab4c2" strokeWidth="1.5" />
      <rect x="192" y="58" width="10" height="5" rx="2" fill="#f5f7fa" />
      <rect x="18" y="58" width="8" height="5" rx="2" fill="#c0392b" />
      {[58, 166].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="78" r="15" fill="#1d232c" />
          <circle cx={cx} cy="78" r="9" fill="#8a96a6" />
          <circle cx={cx} cy="78" r="3" fill="#1d232c" />
        </g>
      ))}
      <defs>
        <linearGradient id="carShade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#5c6b80" stopOpacity="0.35" />
        </linearGradient>
      </defs>
    </svg>
  )
}

function Home() {
  const user = getUser()
  const userId = user?.id
  const units = useUnits()

  const [vehicles, setVehicles] = useState<VehicleDoc[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [formMode, setFormMode] = useState<'add' | 'edit' | null>(null)
  const [form, setForm] = useState<VehicleForm>(emptyForm)
  const [formStart, setFormStart] = useState<VehicleForm>(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const [showDetails, setShowDetails] = useState(false)
  const [showAllSessions, setShowAllSessions] = useState(false)

  // Load this user's vehicles from the API
  const loadVehicles = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setLoadError('')
    try {
      const docs = await getVehicles(userId)
      setVehicles(docs)
      setSelectedId((id) => (docs.some((d) => d._id === id) ? id : (docs[0]?._id ?? null)))
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load your vehicles.')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    loadVehicles()
  }, [loadVehicles])

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const selected = vehicles.find((v) => v._id === selectedId) ?? null
  const massKg = selected?.vehicle.weightWithDriver ?? 0
  const sessionRows = selected
    ? sortSessions(selected.sessions ?? []).map((session) => ({ session, stats: analyzeSession(session, massKg) }))
    : []
  const visibleSessions = showAllSessions ? sessionRows : sessionRows.slice(0, 2)
  const bestLaunch = sessionRows.reduce<number | null>((best, row) => {
    const time = launchTime(row.stats, units)
    return time !== null && (best === null || time < best) ? time : best
  }, null)
  const peakHp = sessionRows.reduce((max, row) => Math.max(max, row.stats.peakPowerHp), 0)

  // Weight fields are typed in the chosen units and converted to kg before saving
  const toFormValue = (kg: number) => String(Math.round(kgToDisplay(kg, units)))

  const openAddForm = () => {
    setForm(emptyForm)
    setFormStart(emptyForm)
    setFormError('')
    setConfirmDelete(false)
    setFormMode('add')
  }

  const openEditForm = () => {
    if (!selected) return
    const start = {
      name: selected.vehicle.name,
      withDriver: toFormValue(selected.vehicle.weightWithDriver),
      withoutDriver: toFormValue(selected.vehicle.weightWithoutDriver),
    }
    setForm(start)
    setFormStart(start)
    setFormError('')
    setConfirmDelete(false)
    setFormMode('edit')
  }

  const closeForm = () => {
    setFormMode(null)
    setFormError('')
  }

  // Converts a weight field to kg. An untouched field keeps its exact stored value,
  // so editing in pounds doesn't nudge the saved kg through rounding.
  const fieldToKg = (field: 'withDriver' | 'withoutDriver', storedKg: number | undefined) => {
    if (formMode === 'edit' && storedKg !== undefined && form[field] === formStart[field]) return storedKg
    return Math.round(displayToKg(Number(form[field]), units) * 10) / 10
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const name = form.name.trim()
    if (!name) {
      setFormError('Give your vehicle a name.')
      return
    }
    if (!(Number(form.withDriver) > 0) || !(Number(form.withoutDriver) > 0)) {
      setFormError(`Enter both weights in ${weightUnit(units)}.`)
      return
    }
    const editing = formMode === 'edit' ? selected : null
    const weightWithDriver = fieldToKg('withDriver', editing?.vehicle.weightWithDriver)
    const weightWithoutDriver = fieldToKg('withoutDriver', editing?.vehicle.weightWithoutDriver)
    if (weightWithDriver < weightWithoutDriver) {
      setFormError('Weight with driver should be at least the weight without driver.')
      return
    }

    const info: VehicleInfo = {
      userId: user.id,
      name,
      weightWithDriver,
      weightWithoutDriver,
      photoUrl: editing?.vehicle.photoUrl ?? null,
    }

    setSaving(true)
    setFormError('')
    try {
      if (editing) {
        const updated = await updateVehicle(editing._id, info)
        setVehicles((list) => list.map((v) => (v._id === editing._id ? { ...updated, sessions: updated.sessions ?? v.sessions } : v)))
      } else {
        const created = await createVehicle(info)
        setVehicles((list) => [...list, created])
        setSelectedId(created._id)
        setShowDetails(false)
        setShowAllSessions(false)
      }
      setFormMode(null)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the vehicle.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selected) return
    setDeleting(true)
    setDeleteError('')
    try {
      await deleteVehicle(selected._id)
      const remaining = vehicles.filter((v) => v._id !== selected._id)
      setVehicles(remaining)
      setSelectedId(remaining[0]?._id ?? null)
      setConfirmDelete(false)
      setShowDetails(false)
      setShowAllSessions(false)
      if (formMode === 'edit') setFormMode(null)
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete the vehicle.')
    } finally {
      setDeleting(false)
    }
  }

  const selectVehicle = (id: string) => {
    setSelectedId(id)
    setShowDetails(false)
    setShowAllSessions(false)
    setConfirmDelete(false)
    setDeleteError('')
    if (formMode === 'edit') setFormMode(null)
  }

  // Power to weight: hp per tonne (metric) or pounds per hp (imperial)
  const powerToWeight = () => {
    if (!selected || peakHp <= 0) return '—'
    return units === 'imperial'
      ? `${(kgToDisplay(massKg, units) / peakHp).toFixed(1)} lb/hp`
      : `${Math.round((peakHp / massKg) * 1000)} hp/t`
  }

  return (
    <div className="home" id="top">
      <AppHeader user={user} active="tabHome" />

      <main className="home-main">
        <div className="home-heading">
          <div>
            <h1>Welcome back, {user.firstName}</h1>
            <p>Your garage, your setup, your next run.</p>
          </div>
          <UnitsToggle />
        </div>

        <div className="home-grid">
          <section className="garage" id="garage" aria-labelledby="garageTitle">
            <div className="section-head">
              <h2 id="garageTitle">Your garage</h2>
              {!loading && !loadError && (
                <small>
                  {vehicles.length} {vehicles.length === 1 ? 'vehicle' : 'vehicles'}
                </small>
              )}
            </div>
            <p className="section-sub">Select a vehicle to see its setup and runs.</p>

            {loading ? (
              <p className="garage-status" role="status">
                Loading your garage…
              </p>
            ) : loadError ? (
              <div className="garage-status garage-status-error" role="alert">
                <span>{loadError}</span>
                <button id="retryLoad" type="button" className="link-button" onClick={loadVehicles}>
                  Try again
                </button>
              </div>
            ) : vehicles.length === 0 ? (
              <p className="garage-status">No vehicles yet. Add your first car to get started.</p>
            ) : (
              <ul className="vehicle-list">
                {vehicles.map((doc) => {
                  const active = doc._id === selected?._id
                  return (
                    <li key={doc._id}>
                      <button
                        type="button"
                        className={active ? 'vehicle-item vehicle-item-active' : 'vehicle-item'}
                        aria-pressed={active}
                        onClick={() => selectVehicle(doc._id)}
                      >
                        <span className="vehicle-icon">
                          <CarIcon />
                        </span>
                        <span className="vehicle-name">{doc.vehicle.name}</span>
                        <span className="vehicle-radio" aria-hidden="true" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}

            {!loading && !loadError &&
              (formMode ? (
                <form className="vehicle-form" onSubmit={handleSubmit} noValidate>
                  <strong>{formMode === 'edit' ? 'Edit vehicle' : 'Add vehicle'}</strong>
                  {formError && (
                    <p className="vehicle-form-error" role="alert">
                      {formError}
                    </p>
                  )}
                  <label htmlFor="vehicleName">Name</label>
                  <input
                    id="vehicleName"
                    type="text"
                    placeholder="e.g. Track Civic"
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                  <div className="vehicle-form-row">
                    <div>
                      <label htmlFor="vehicleWithDriver">With driver ({weightUnit(units)})</label>
                      <input
                        id="vehicleWithDriver"
                        type="number"
                        min="1"
                        inputMode="numeric"
                        value={form.withDriver}
                        onChange={(e) => setForm({ ...form, withDriver: e.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="vehicleWithoutDriver">Without driver ({weightUnit(units)})</label>
                      <input
                        id="vehicleWithoutDriver"
                        type="number"
                        min="1"
                        inputMode="numeric"
                        value={form.withoutDriver}
                        onChange={(e) => setForm({ ...form, withoutDriver: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="vehicle-form-actions">
                    <button type="button" className="home-btn home-btn-ghost" onClick={closeForm} disabled={saving}>
                      Cancel
                    </button>
                    <button id="saveVehicle" type="submit" className="home-btn home-btn-primary" disabled={saving}>
                      {saving ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                </form>
              ) : (
                <button id="addVehicle" type="button" className="add-vehicle" onClick={openAddForm}>
                  <span aria-hidden="true">+</span> Add vehicle
                </button>
              ))}
          </section>

          {selected && (
            <section className="vehicle-panel" aria-label="Selected vehicle">
              <div className="selected-card">
                <small className="selected-label">Selected vehicle</small>
                <div className="selected-main">
                  <h2>{selected.vehicle.name}</h2>
                  <CarArt />
                </div>
                <div className="weight-row">
                  <div className="weight-tile">
                    <strong>{formatWeight(selected.vehicle.weightWithDriver, units)}</strong>
                    <small>With driver</small>
                  </div>
                  <div className="weight-tile">
                    <strong>{formatWeight(selected.vehicle.weightWithoutDriver, units)}</strong>
                    <small>Without driver</small>
                  </div>
                </div>
                {showDetails && (
                  <dl className="vehicle-details">
                    <div>
                      <dt>Driver weight</dt>
                      <dd>
                        {formatWeight(selected.vehicle.weightWithDriver - selected.vehicle.weightWithoutDriver, units)}
                      </dd>
                    </div>
                    <div>
                      <dt>Best {launchLabel(units)}</dt>
                      <dd>{bestLaunch !== null ? `${bestLaunch.toFixed(1)} s` : '—'}</dd>
                    </div>
                    <div>
                      <dt>Power to weight</dt>
                      <dd>{powerToWeight()}</dd>
                    </div>
                  </dl>
                )}
              </div>

              <div className="vehicle-actions">
                <button
                  id="viewVehicle"
                  type="button"
                  className="home-btn home-btn-primary home-btn-wide"
                  aria-expanded={showDetails}
                  onClick={() => setShowDetails((open) => !open)}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                      <path d="M4 7h16M4 12h16M4 17h16" />
                      <circle cx="15" cy="7" r="1.8" fill="currentColor" />
                      <circle cx="9" cy="12" r="1.8" fill="currentColor" />
                      <circle cx="13" cy="17" r="1.8" fill="currentColor" />
                    </g>
                  </svg>
                  {showDetails ? 'Hide details' : 'View vehicle'}
                </button>
                <button id="editVehicle" type="button" className="home-btn home-btn-ghost" onClick={openEditForm}>
                  Edit vehicle
                </button>
                <button
                  id="deleteVehicle"
                  type="button"
                  className="home-btn home-btn-danger"
                  onClick={() => {
                    setConfirmDelete(true)
                    setDeleteError('')
                  }}
                  disabled={confirmDelete}
                >
                  Delete
                </button>
              </div>

              {confirmDelete && (
                <div className="delete-confirm" role="alertdialog" aria-labelledby="deleteConfirmText">
                  <p id="deleteConfirmText">
                    Delete <strong>{selected.vehicle.name}</strong>
                    {sessionRows.length > 0 &&
                      ` and its ${sessionRows.length} ${sessionRows.length === 1 ? 'session' : 'sessions'}`}
                    ? This can&rsquo;t be undone.
                  </p>
                  {deleteError && (
                    <p className="vehicle-form-error" role="alert">
                      {deleteError}
                    </p>
                  )}
                  <div className="vehicle-form-actions">
                    <button
                      type="button"
                      className="home-btn home-btn-ghost"
                      onClick={() => setConfirmDelete(false)}
                      disabled={deleting}
                    >
                      Cancel
                    </button>
                    <button
                      id="confirmDelete"
                      type="button"
                      className="home-btn home-btn-danger-solid"
                      onClick={handleDelete}
                      disabled={deleting}
                    >
                      {deleting ? 'Deleting…' : 'Delete vehicle'}
                    </button>
                  </div>
                </div>
              )}

              <p className="panel-note">Record sessions on your phone. Review your garage and results here.</p>

              <div className="sessions" id="sessions">
                <div className="section-head">
                  <h2>Recent sessions</h2>
                  {sessionRows.length > 2 && (
                    <button
                      id="viewAllSessions"
                      type="button"
                      className="link-button"
                      onClick={() => setShowAllSessions((all) => !all)}
                    >
                      {showAllSessions ? 'Show less' : `View all ${sessionRows.length} →`}
                    </button>
                  )}
                </div>
                {visibleSessions.length === 0 ? (
                  <p className="sessions-empty">No sessions yet. Record your first run from the mobile app.</p>
                ) : (
                  <ul className="session-list">
                    {visibleSessions.map(({ session, stats }) => {
                      const time = launchTime(stats, units)
                      return (
                        <li key={session.id}>
                          <Link
                            id={`session-${session.id}`}
                            to={`/sessions/${selected._id}/${session.id}`}
                            className="session-item session-link"
                          >
                            <div>
                              <strong>{selected.vehicle.name}</strong>
                              <small>{formatSessionDate(session.startedAt)}</small>
                            </div>
                            <div className="session-stats">
                              <div>
                                <strong>{time !== null ? `${time.toFixed(1)} s` : '—'}</strong>
                                <small>{launchLabel(units)}</small>
                              </div>
                              <div>
                                <strong>{withCommas(stats.peakPowerHp)} hp</strong>
                                <small>Est. wheel</small>
                              </div>
                            </div>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
                {sessionRows.length > 0 && (
                  <p className="panel-note">Estimated from your phone&rsquo;s sensors · not a dyno measurement.</p>
                )}
              </div>
            </section>
          )}
        </div>
      </main>

      <footer className="home-footer">
        <span>Vehicles and sessions sync with the Accelly mobile app.</span>
        <span>Stored in metric · shown in {units === 'imperial' ? 'mph, lb and ft' : 'km/h, kg and m'}</span>
      </footer>
    </div>
  )
}

export default Home
