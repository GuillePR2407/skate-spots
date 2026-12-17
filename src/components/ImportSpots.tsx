interface Props {
  count: number
  busy: boolean
  onImport(): void
  /** Sin él no se puede rechazar: ya se eligió abrirlo. */
  onDecline?(): void
}

export default function ImportSpots({ count, busy, onImport, onDecline }: Props) {
  const [spots, them] = count === 1 ? ['1 spot', 'it'] : [`${count} spots`, 'them']
  return (
    <section className="import" aria-label="Spots saved in this browser">
      <p>
        You have {spots} saved only in this browser. Add {them} to your account?
      </p>
      <button type="button" className="primary" disabled={busy} onClick={onImport}>
        {busy ? 'Adding…' : `Add ${them}`}
      </button>
      {onDecline && (
        <button type="button" disabled={busy} onClick={onDecline}>
          Not now
        </button>
      )}
    </section>
  )
}
