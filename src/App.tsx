import { useEffect, useMemo, useRef, useState } from 'react'
import { accountsEnabled } from './account/config'
import { createAccountRepository, importSpots } from './account/accountRepository'
import { setDeclined, wasDeclined } from './account/importOffer'
import { createAccountService } from './account/service'
import type { AccountService } from './account/service'
import { useAccount } from './account/useAccount'
import AccountPanel from './components/AccountPanel'
import AppMenu from './components/AppMenu'
import Icon from './components/Icon'
import ImportSpots from './components/ImportSpots'
import SheetHandle from './components/SheetHandle'
import SpotCard from './components/SpotCard'
import SpotForm from './components/SpotForm'
import SpotList from './components/SpotList'
import SpotMap from './components/SpotMap'
import ThemeToggle from './components/ThemeToggle'
import { useLeaving } from './motion'
import { isNarrow } from './screen'
import { shapeStyle } from './shapes'
import { createCatalogue } from './spots/catalogue'
import { START_CENTER } from './spots/curated'
import { filterSpots, sortByDistance } from './spots/logic'
import { browserStorage, createLocalRepository } from './spots/repository'
import type { SpotRepository } from './spots/repository'
import { readLinkedSpot, shareSpot, showInAddressBar } from './spotLink'
import { NO_FILTERS } from './spots/types'
import type { Coordinates, Spot, SpotDraft, SpotFilters } from './spots/types'
import { useSpots } from './spots/useSpots'
import { useTheme } from './theme'
import { messageFor } from './userError'

type Mode =
  | { kind: 'browse' }
  | { kind: 'account' }
  | { kind: 'picking' }
  | { kind: 'form'; initial: SpotDraft; position: { lat: number; lng: number }; editing?: Spot }

const BROWSE: Mode = { kind: 'browse' }
const localRepository = createLocalRepository(browserStorage, createCatalogue())
const accountService = accountsEnabled() ? createAccountService() : null

const emptyDraft = (lat: number, lng: number): SpotDraft => ({
  name: '', city: '', country: '', lat, lng, type: 'street', status: 'active', description: '', obstacles: [],
})

interface Props {
  repository?: SpotRepository
  /** null oculta las cuentas. */
  accounts?: AccountService | null
}

export default function App({ repository = localRepository, accounts = accountService }: Props) {
  const accountState = useAccount(accounts)
  const signedIn = accountState.account.kind === 'ready'
  const current = useMemo(
    () => (accounts && signedIn ? createAccountRepository(repository, accounts.spots) : repository),
    [repository, accounts, signedIn],
  )
  const loaded = useSpots(current)
  const { loading, reload, create, update, remove } = loaded
  // Al salir, los spots de la cuenta desaparecen sin esperar a la siguiente carga.
  const spots = signedIn ? loaded.spots : loaded.spots.filter((spot) => !spot.inAccount)
  const warning =
    (loaded.settled ? loaded.warning : undefined) ??
    (accountState.account.kind === 'failed' ? "We couldn't reach your account, so your private spots aren't here." : undefined)
  const { theme, toggle: toggleTheme } = useTheme()
  const [center, setCenter] = useState<Coordinates>(START_CENTER)
  const card = useRef<HTMLElement>(null)
  const [filters, setFilters] = useState(NO_FILTERS)
  // El id del enlace con el que se abrió la página, hasta que se use o se descarte.
  const [linkedId, setLinkedId] = useState(readLinkedSpot)
  const [selectedId, setSelectedId] = useState(linkedId)
  const [mode, setMode] = useState<Mode>(BROWSE)
  const [listOpen, setListOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [dismissed, setDismissed] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [, setAnswered] = useState(0)
  const [wasSignedIn, setWasSignedIn] = useState(signedIn)

  if (wasSignedIn !== signedIn) {
    setWasSignedIn(signedIn)
    // Al salir tampoco pueden quedar abiertos la ficha, el enlace ni el formulario de un spot privado.
    if (!signedIn) {
      if (loaded.spots.some((spot) => spot.id === selectedId && spot.inAccount)) select(null)
      if (mode.kind === 'form' && mode.editing?.inAccount) setMode(BROWSE)
    }
  }

  const placing = mode.kind === 'picking' || mode.kind === 'form'
  // Quien vuelve de Google sin cuenta tiene que crearla o cancelar.
  const accountOpen = mode.kind === 'account' || (!placing && accountState.account.kind === 'unfinished')
  const visible = filterSpots(spots, filters)
  const selected = visible.find((spot) => spot.id === selectedId)
  const { shown, leaving } = useLeaving(
    placing ? undefined : selected,
    (last) => !placing && visible.some((spot) => spot.id === last.id),
  )
  const onlyHere = signedIn && loaded.settled ? spots.filter((s) => s.source === 'user' && !s.inAccount) : []
  // Un enlace a un spot privado no se puede dar por roto hasta saber si hay cuenta y qué contiene.
  const ready = loaded.settled && accountState.account.kind !== 'loading'
  // Con un aviso de carga faltan datos: el spot puede existir.
  const brokenLink = ready && !warning && linkedId !== null && !spots.some((spot) => spot.id === linkedId)
  const message =
    notice ??
    (brokenLink ? "Couldn't find that spot. It may have been removed." : undefined) ??
    (warning !== dismissed ? warning : undefined)

  useEffect(() => showInAddressBar(selectedId), [selectedId])

  function dismiss() {
    if (notice) setNotice(null)
    else if (brokenLink) select(null)
    else setDismissed(warning ?? null)
  }

  function applyFilters(next: SpotFilters) {
    setFilters(next)
    if (!filterSpots(spots, next).some((spot) => spot.id === selectedId)) select(null)
  }

  function select(id: string | null) {
    setLinkedId(null)
    setSelectedId(id)
    if (id !== null) setListOpen(false)
  }

  async function importAll() {
    if (!accounts) return
    setImporting(true)
    const { added, error } = await importSpots(onlyHere, repository, accounts.spots)
    await reload()
    setImporting(false)
    if (error === undefined) return
    console.warn(error)
    const reason = messageFor(error, 'Check your connection and try again.')
    setNotice(`Added ${added} of ${onlyHere.length}. The rest are still in this browser. ${reason}`)
  }

  function declineImport() {
    setDeclined(true)
    // La respuesta vive en el navegador: solo hay que volver a pintar.
    setAnswered((times) => times + 1)
  }

  async function save(draft: SpotDraft, editing?: Spot) {
    const spot = editing ? await update(editing.id, draft) : await create(draft)
    setFilters(NO_FILTERS)
    select(spot.id)
    setMode(BROWSE)
  }

  async function share(spot: Spot) {
    try {
      return await shareSpot(spot)
    } catch {
      setNotice("Couldn't copy the link. You can copy it from the address bar.")
      return false
    }
  }

  async function removeSelected(id: string) {
    setLinkedId(null)
    try {
      await remove(id)
      select(null)
    } catch (error) {
      const inAccount = spots.some((spot) => spot.id === id && spot.inAccount)
      setNotice(
        messageFor(
          error,
          inAccount
            ? "Couldn't delete the spot. Check your connection and try again."
            : "Couldn't delete the spot. Your browser may be blocking storage.",
        ),
      )
    }
  }

  return (
    <div className="app">
      <main className={listOpen || accountOpen ? 'stage list-open' : 'stage'}>
        <SpotMap
          theme={theme}
          spots={visible}
          selectedId={selected?.id ?? null}
          overlay={card}
          picking={placing}
          draft={mode.kind === 'form' ? mode.position : null}
          onSelect={select}
          onPick={(lat, lng) =>
            setMode((current) =>
              current.kind === 'form'
                ? { ...current, position: { lat, lng } }
                : { kind: 'form', initial: emptyDraft(lat, lng), position: { lat, lng } },
            )
          }
          onTap={() => {
            // En móvil, tocar el mapa que asoma por encima del panel es volver a él.
            setListOpen(false)
            if (mode.kind === 'account' && isNarrow()) setMode(BROWSE)
          }}
          onCenterChange={setCenter}
          onLocateError={() =>
            setNotice("Couldn't get your location. Check your browser's location permission.")
          }
        />
        {message && (
          <div className="notice" role="alert">
            <p>{message}</p>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={dismiss}
            >
              <Icon name="close" />
            </button>
          </div>
        )}
        {mode.kind === 'picking' && (
          <div className="hint">
            <p role="status">Tap the map where the spot is</p>
          </div>
        )}
        {shown && (
          <SpotCard
            key={shown.id}
            ref={card}
            spot={shown}
            leaving={leaving}
            signedIn={signedIn}
            onClose={() => select(null)}
            onShare={() => share(shown)}
            onEdit={() => {
              const { name, city, country, lat, lng, type, status, description, obstacles } = shown
              const initial = { name, city, country, lat, lng, type, status, description, obstacles }
              setMode({ kind: 'form', initial, position: { lat, lng }, editing: shown })
            }}
            onDelete={() => void removeSelected(shown.id)}
          />
        )}
      </main>
      <aside className={listOpen || accountOpen || mode.kind === 'form' ? 'panel open' : 'panel'}>
        <AppMenu>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          {accounts && !placing && !accountOpen && (
            <button type="button" className="account-button" onClick={() => setMode({ kind: 'account' })}>
              <Icon name="person" />
              {accountState.account.kind === 'ready' ? 'Account' : 'Sign in'}
            </button>
          )}
        </AppMenu>
        {mode.kind === 'browse' && !accountOpen && <SheetHandle open={listOpen} onChange={setListOpen} />}
        {mode.kind === 'form' ? (
          <SpotForm
            key={mode.editing?.id ?? 'new'}
            initial={mode.initial}
            position={mode.position}
            title={mode.editing ? 'Edit spot' : 'Add spot'}
            inAccount={mode.editing ? mode.editing.inAccount : signedIn}
            onSubmit={(draft) => save(draft, mode.editing)}
            onCancel={() => setMode(BROWSE)}
          />
        ) : accountOpen ? (
          <AccountPanel state={accountState} onClose={() => setMode(BROWSE)}>
            {onlyHere.length > 0 && (
              <ImportSpots count={onlyHere.length} busy={importing} onImport={() => void importAll()} />
            )}
          </AccountPanel>
        ) : (
          <>
            {onlyHere.length > 0 && !wasDeclined() && (
              <ImportSpots
                count={onlyHere.length}
                busy={importing}
                onImport={() => void importAll()}
                onDecline={declineImport}
              />
            )}
            {loading ? (
              <p className="empty loading" style={shapeStyle('skatepark')}>
                <span className="loader" aria-hidden="true" />
                Loading spots…
              </p>
            ) : (
              <SpotList
                spots={sortByDistance(visible, center)}
                center={center}
                filters={filters}
                selectedId={selected?.id ?? null}
                signedIn={signedIn}
                onFiltersChange={applyFilters}
                onSelect={select}
              />
            )}
            <div className="dock">
              {mode.kind === 'picking' ? (
                <button type="button" onClick={() => setMode(BROWSE)}>
                  Cancel
                </button>
              ) : (
                <>
                  <button type="button" className="toggle" onClick={() => setListOpen(true)}>
                    <Icon name="list" />
                    View list
                  </button>
                  <button
                    type="button"
                    className="primary add"
                    onClick={() => {
                      setListOpen(false)
                      select(null)
                      setMode({ kind: 'picking' })
                    }}
                  >
                    <Icon name="add" />
                    Add spot
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
