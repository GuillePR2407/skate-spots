import { useState } from 'react'
import { validateDraft } from '../spots/logic'
import type { DraftErrors } from '../spots/logic'
import { OBSTACLE_LABELS, STATUS_LABELS, TYPE_LABELS } from '../spots/types'
import type { Obstacle, SpotDraft, SpotStatus, SpotType } from '../spots/types'

interface Props {
  initial: SpotDraft
  /** El punto vive en el mapa, que lo puede mover mientras el formulario está abierto. */
  position: { lat: number; lng: number }
  title: string
  onSubmit(draft: SpotDraft): Promise<void>
  onCancel(): void
}

export default function SpotForm({ initial, position, title, onSubmit, onCancel }: Props) {
  const [draft, setDraft] = useState(initial)
  const [errors, setErrors] = useState<DraftErrors>({})
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const set = (change: Partial<SpotDraft>) => setDraft((current) => ({ ...current, ...change }))

  /** Conserva el orden del catálogo, sin importar en qué orden se marquen. */
  function toggleObstacle(changed: Obstacle, checked: boolean) {
    const all = Object.keys(OBSTACLE_LABELS) as Obstacle[]
    set({ obstacles: all.filter((item) => (item === changed ? checked : draft.obstacles.includes(item))) })
  }

  async function save() {
    const result = validateDraft({ ...draft, ...position })
    setErrors(result.ok ? {} : result.errors)
    if (!result.ok) return
    setSaving(true)
    setFailed(false)
    try {
      await onSubmit(result.draft)
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <h2>{title}</h2>
      <p className="help">Tap the map or drag the marker to move the spot.</p>
      <p className="storage-note">
        Your spots are only saved in this browser. Nobody else can see them, and clearing your browsing
        data deletes them.
      </p>
      <label>
        Name
        <input
          autoFocus
          value={draft.name}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'name-error' : undefined}
          onChange={(event) => set({ name: event.target.value })}
        />
      </label>
      {errors.name && (
        <p id="name-error" className="error">
          {errors.name}
        </p>
      )}
      <div className="pair">
        <label>
          City
          <input value={draft.city} onChange={(event) => set({ city: event.target.value })} />
        </label>
        <label>
          Country
          <input value={draft.country} onChange={(event) => set({ country: event.target.value })} />
        </label>
      </div>
      <div className="pair">
        <label>
          Type
          <select value={draft.type} onChange={(event) => set({ type: event.target.value as SpotType })}>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={draft.status}
            onChange={(event) => set({ status: event.target.value as SpotStatus })}
          >
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="obstacles">
        <legend>Obstacles</legend>
        {(Object.entries(OBSTACLE_LABELS) as [Obstacle, string][]).map(([value, label]) => (
          <label key={value}>
            <input
              type="checkbox"
              checked={draft.obstacles.includes(value)}
              onChange={(event) => toggleObstacle(value, event.target.checked)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <label>
        Description
        <textarea
          rows={4}
          value={draft.description}
          onChange={(event) => set({ description: event.target.value })}
        />
      </label>
      {(errors.lat || errors.lng) && <p className="error">{errors.lat ?? errors.lng}</p>}
      {failed && (
        <p className="error" role="alert">
          Couldn't save the spot. Your browser may be out of space or blocking storage.
        </p>
      )}
      <div className="actions">
        <button type="submit" className="primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
