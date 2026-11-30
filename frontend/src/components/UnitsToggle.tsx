import { setUnits, useUnits, type Units } from '../units.ts'

const options: { value: Units; label: string; hint: string }[] = [
  { value: 'imperial', label: 'Imperial', hint: 'mph · lb · ft' },
  { value: 'metric', label: 'Metric', hint: 'km/h · kg · m' },
]

// Imperial / Metric switch. Values are stored in metric; this only changes how they're shown.
function UnitsToggle() {
  const units = useUnits()
  return (
    <div className="units-toggle" role="radiogroup" aria-label="Units">
      {options.map((option) => (
        <button
          key={option.value}
          id={`units-${option.value}`}
          type="button"
          role="radio"
          aria-checked={units === option.value}
          title={option.hint}
          className={units === option.value ? 'units-option units-option-active' : 'units-option'}
          onClick={() => setUnits(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export default UnitsToggle
