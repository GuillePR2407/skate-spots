import { useState } from 'react'
import { validateDraft } from '../spots/logic'
import type { DraftErrors } from '../spots/logic'
import { STATUS_LABELS, TYPE_LABELS } from '../spots/types'
import type { SpotDraft, SpotStatus, SpotType } from '../spots/types'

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
      <p className="help">Pulsa en el mapa o arrastra el marcador para mover el spot.</p>
      <label>
        Nombre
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
          Ciudad
          <input value={draft.city} onChange={(event) => set({ city: event.target.value })} />
        </label>
        <label>
          País
          <input value={draft.country} onChange={(event) => set({ country: event.target.value })} />
        </label>
      </div>
      <div className="pair">
        <label>
          Tipo
          <select value={draft.type} onChange={(event) => set({ type: event.target.value as SpotType })}>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Estado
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
      <label>
        Descripción
        <textarea
          rows={4}
          value={draft.description}
          onChange={(event) => set({ description: event.target.value })}
        />
      </label>
      {(errors.lat || errors.lng) && <p className="error">{errors.lat ?? errors.lng}</p>}
      {failed && (
        <p className="error" role="alert">
          No se pudo guardar el spot. Puede que el navegador no tenga espacio o bloquee el almacenamiento.
        </p>
      )}
      <div className="actions">
        <button type="submit" className="primary" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
        <button type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
