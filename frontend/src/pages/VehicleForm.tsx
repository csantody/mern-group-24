import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import AppHeader from '../components/AppHeader.tsx'
import { createVehicle, getUser, getVehicle, updateVehicle, type VehicleDoc } from '../api.ts'
import { displayToKg, kgToDisplay, useUnits, weightUnit } from '../units.ts'
import './Home.css'
import './VehicleForm.css'

type Fields = {
  name: string
  withoutDriver: string
  withDriver: string
}

const emptyFields: Fields = { name: '', withoutDriver: '', withDriver: '' }

function ImagePlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 5h6M19 2v6" />
        <path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5" />
        <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        <circle cx="9" cy="9" r="2" />
      </g>
    </svg>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// Figma: "Accelly add vehicle". Used for both adding (/garage/new) and editing (/garage/:vehicleId/edit).
// Weights are typed in the chosen units and saved to the API in kg.
function VehicleForm() {
  const { vehicleId } = useParams()
  const navigate = useNavigate()
  const user = getUser()
  const units = useUnits()
  const editing = Boolean(vehicleId)

  const [existing, setExisting] = useState<VehicleDoc | null>(null)
  const [loading, setLoading] = useState(editing)
  const [loadError, setLoadError] = useState('')
  const [fields, setFields] = useState<Fields>(emptyFields)
  const [startFields, setStartFields] = useState<Fields>(emptyFields)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Edit mode: load the car and fill in the form (weights shown in the chosen units)
  useEffect(() => {
    if (!vehicleId) return
    let active = true
    getVehicle(vehicleId)
      .then((doc) => {
        if (!active) return
        if (doc.vehicle.userId !== getUser()?.id) {
          setLoadError('Vehicle not found.')
          return
        }
        const show = (kg: number) => String(Math.round(kgToDisplay(kg, units)))
        const start = {
          name: doc.vehicle.name,
          withoutDriver: show(doc.vehicle.weightWithoutDriver),
          withDriver: show(doc.vehicle.weightWithDriver),
        }
        setExisting(doc)
        setFields(start)
        setStartFields(start)
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : 'Could not load this vehicle.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
    // Units only affect the first fill; changing them later shouldn't wipe what was typed
  }, [vehicleId])

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const backToGarage = () => navigate('/home', { state: existing ? { selectedId: existing._id } : undefined })

  // An untouched weight keeps its exact stored kg, so editing in pounds doesn't nudge it through rounding
  const toKg = (field: 'withoutDriver' | 'withDriver', storedKg: number | undefined) => {
    if (storedKg !== undefined && fields[field] === startFields[field]) return storedKg
    return Math.round(displayToKg(Number(fields[field].replace(',', '.')), units) * 10) / 10
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const name = fields.name.trim()
    const without = Number(fields.withoutDriver.replace(',', '.'))
    const withDriver = Number(fields.withDriver.replace(',', '.'))
    if (!name) {
      setError('Enter a vehicle name.')
      return
    }
    if (!(without > 0) || !(withDriver > 0)) {
      setError(`Enter both weights in ${weightUnit(units)}.`)
      return
    }
    const weightWithoutDriver = toKg('withoutDriver', existing?.vehicle.weightWithoutDriver)
    const weightWithDriver = toKg('withDriver', existing?.vehicle.weightWithDriver)
    if (weightWithDriver < weightWithoutDriver) {
      setError('Weight with driver can’t be less than without driver.')
      return
    }

    const info = {
      userId: user.id,
      name,
      weightWithoutDriver,
      weightWithDriver,
      photoUrl: existing?.vehicle.photoUrl ?? null,
    }

    setError('')
    setSaving(true)
    try {
      const saved = existing ? await updateVehicle(existing._id, info) : await createVehicle(info)
      navigate('/home', { state: { selectedId: saved._id } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the vehicle.')
      setSaving(false)
    }
  }

  const unit = weightUnit(units)

  return (
    <div className="home">
      <AppHeader user={user} active="tabGarage" />

      <main className="vf-main">
        <Link id="garageReturn" to="/home#garage" className="vf-return" state={existing ? { selectedId: existing._id } : undefined}>
          ← Home / Garage
        </Link>

        <div className="vf-intro">
          <h1>{editing ? 'Edit vehicle' : 'Add vehicle'}</h1>
          <p>Add a name, an optional photo, and your vehicle weights.</p>
        </div>

        {loading ? (
          <p className="garage-status vf-status" role="status">
            Loading vehicle…
          </p>
        ) : loadError ? (
          <div className="garage-status garage-status-error vf-status" role="alert">
            <span>{loadError}</span>
            <Link to="/home#garage" className="link-button">
              Back to garage
            </Link>
          </div>
        ) : (
          <form className="vf-form" onSubmit={handleSubmit} noValidate>
            <div className="vf-card">
              {error && (
                <p className="vehicle-form-error" role="alert">
                  {error}
                </p>
              )}

              <section className="vf-section" aria-labelledby="identityTitle">
                <h2 id="identityTitle" className="vf-section-title">
                  Vehicle identity
                </h2>
                <div className="vf-field">
                  <label htmlFor="vehicleName">Vehicle name *</label>
                  <div className="vf-input">
                    <input
                      id="vehicleName"
                      type="text"
                      placeholder="Daily GTI"
                      maxLength={120}
                      autoComplete="off"
                      value={fields.name}
                      onChange={(e) => setFields({ ...fields, name: e.target.value })}
                    />
                  </div>
                </div>
                <div className="vf-photo">
                  <span className="vf-photo-icon">
                    <ImagePlusIcon />
                  </span>
                  <span className="vf-photo-text">
                    <strong>Add a photo · Optional</strong>
                    <small>JPG or PNG, up to 10 MB</small>
                  </span>
                </div>
              </section>

              <section className="vf-section vf-section-weights" aria-labelledby="weightsTitle">
                <h2 id="weightsTitle" className="vf-section-title">
                  Vehicle weights
                </h2>
                <div className="vf-field">
                  <label htmlFor="weightWithoutDriver">Vehicle weight without driver *</label>
                  <div className="vf-input">
                    <input
                      id="weightWithoutDriver"
                      type="text"
                      inputMode="decimal"
                      placeholder={units === 'imperial' ? '3030' : '1375'}
                      value={fields.withoutDriver}
                      onChange={(e) => setFields({ ...fields, withoutDriver: e.target.value })}
                    />
                    <span className="vf-unit">{unit}</span>
                  </div>
                </div>
                <div className="vf-field">
                  <label htmlFor="weightWithDriver">Vehicle weight with driver *</label>
                  <div className="vf-input">
                    <input
                      id="weightWithDriver"
                      type="text"
                      inputMode="decimal"
                      placeholder={units === 'imperial' ? '3200' : '1450'}
                      value={fields.withDriver}
                      onChange={(e) => setFields({ ...fields, withDriver: e.target.value })}
                    />
                    <span className="vf-unit">{unit}</span>
                  </div>
                </div>
              </section>
            </div>

            <div className="vf-actions">
              <p>Save to your garage. You can edit specs later.</p>
              <div className="vf-buttons">
                <button id="cancelVehicle" type="button" className="vf-btn vf-btn-cancel" onClick={backToGarage} disabled={saving}>
                  Cancel
                </button>
                <button id="saveVehicle" type="submit" className="vf-btn vf-btn-save" disabled={saving}>
                  <CheckIcon />
                  {saving ? 'Saving…' : 'Save vehicle'}
                </button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}

export default VehicleForm
