import { useEffect, useMemo, useRef, useState } from 'react'
import { accountsEnabled } from './account/config'
import { createAccountRepository, importSpots } from './account/accountRepository'
import { setDeclined, wasDeclined } from './account/importOffer'
import { createAccountService } from './account/service'
import type { AccountService } from './account/service'
import { useReview } from './account/useReview'
import { useAccount } from './account/useAccount'
import AccountPanel from './components/AccountPanel'
import AppMenu from './components/AppMenu'
import Icon from './components/Icon'
import ImportSpots from './components/ImportSpots'
import ReviewPanel from './components/ReviewPanel'
import SheetHandle from './components/SheetHandle'
import SpotCard from './components/SpotCard'
import SpotForm from './components/SpotForm'
import SpotList from './components/SpotList'
import SpotMap from './components/SpotMap'
import ThemeToggle from './components/ThemeToggle'
import VideoList from './components/VideoList'
import { useLeaving } from './motion'
import { isNarrow } from './screen'
import { shapeStyle } from './shapes'
import { createCatalogue } from './spots/catalogue'
import { START_CENTER } from './spots/curated'
import { filterSpots, findNearby, isSuggested, sortByDistance, toDraft } from './spots/logic'
import { MAX_STOPS, SAFE_STOPS_ON_PHONE, routeUrl, shortestOrder } from './spots/route'
import { browserStorage, createLocalRepository } from './spots/repository'
import type { SpotRepository } from './spots/repository'
import { readLinkedSpot, shareSpot, showInAddressBar } from './spotLink'
import type { Photo } from './spots/photos'
import { NO_FILTERS } from './spots/types'
import type { Coordinates, PendingProposal, Rejection, Spot, SpotDraft, SpotFilters } from './spots/types'
import { useSpots } from './spots/useSpots'
import { useTheme } from './theme'
import { UserError, messageFor } from './userError'
import { loadVideos } from './videos'
import type { Video } from './videos'

type Mode =
  | { kind: 'browse' }
  | { kind: 'account' }
  | { kind: 'videos' }
  | { kind: 'picking' }
  /** Elegir spots para una ruta, en el orden en que se han pulsado. */
  | { kind: 'route'; ids: string[] }
  /** Revisar propuestas. Sin id, o si ya no está, se ve la más antigua. */
  | { kind: 'review'; id?: string }
  /** `correcting` es la propuesta que se corrige antes de aprobarla. */
  | { kind: 'form'; initial: SpotDraft; position: Coordinates; editing?: Spot; correcting?: PendingProposal }

const BROWSE: Mode = { kind: 'browse' }
const localRepository = createLocalRepository(browserStorage, createCatalogue())
const accountService = accountsEnabled() ? createAccountService() : null

const emptyDraft = (lat: number, lng: number): SpotDraft => ({
  name: '', city: '', country: '', lat, lng, type: 'street', status: 'active', description: '', obstacles: [],
})

function routeHint(stops: Spot[], located: boolean) {
  if (stops.length === 0) return 'Tap the spots you want to visit'
  const count = `${stops.length} of ${MAX_STOPS} spots.`
  if (isNarrow() && stops.length > SAFE_STOPS_ON_PHONE) return `${count} Google Maps may show fewer stops in the browser than in its app.`
  return located || stops.length === 1 ? count : `${count} Starts at ${stops[0].name}. Tap "Locate me" to start where you are.`
}

interface Props {
  repository?: SpotRepository
  /** null oculta las cuentas. */
  accounts?: AccountService | null
  videos?: () => Promise<Video[]>
}

const fetchVideos = () => loadVideos()

export default function App({ repository = localRepository, accounts = accountService, videos = fetchVideos }: Props) {
  const accountState = useAccount(accounts)
  const signedIn = accountState.account.kind === 'ready'
  const current = useMemo(
    () => (accounts && signedIn ? createAccountRepository(repository, accounts.spots) : repository),
    [repository, accounts, signedIn],
  )
  const loaded = useSpots(current)
  const { loading, reload, create, update, remove } = loaded
  // Al salir, los spots de la cuenta desaparecen sin esperar a la siguiente carga.
  const [retired, setRetired] = useState<string[]>([])
  // Las fotos que acaba de cambiar el administrador, por spot: el catálogo tarda unos minutos en enterarse.
  const [photos, setPhotos] = useState<Record<string, string[]>>({})
  // Se memoriza porque useLeaving compara los spots por identidad.
  const withPhotos = useMemo(
    () => loaded.spots.map((spot) => (photos[spot.id] ? { ...spot, photos: photos[spot.id] } : spot)),
    [loaded.spots, photos],
  )
  const spots = withPhotos.filter((spot) => (signedIn || !spot.inAccount) && !retired.includes(spot.id))
  const publicSpots = spots.filter((spot) => spot.source === 'curated')
  const isAdmin = accountState.account.kind === 'ready' && accountState.account.admin === true
  const review = useReview(accounts && isAdmin ? accounts.review : null)
  const warning =
    (loaded.settled ? loaded.warning : undefined) ??
    (accountState.account.kind === 'failed' ? "We couldn't reach your account, so your private spots aren't here." : undefined)
  const { theme, toggle: toggleTheme } = useTheme()
  const [center, setCenter] = useState<Coordinates>(START_CENTER)
  const card = useRef<HTMLElement>(null)
  const [here, setHere] = useState<Coordinates | null>(null)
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
      if (mode.kind === 'review' || (mode.kind === 'form' && (mode.editing?.inAccount || mode.correcting))) setMode(BROWSE)
    }
  }

  const reviewing = mode.kind === 'review'
  const waiting = review.pending?.length ?? 0
  const placing = mode.kind === 'picking' || mode.kind === 'form'
  // Quien vuelve de Google sin cuenta tiene que crearla o cancelar.
  const accountOpen = mode.kind === 'account' || (!placing && accountState.account.kind === 'unfinished')
  const watching = mode.kind === 'videos' && !accountOpen
  const visible = filterSpots(spots, filters)
  const proposal = reviewing ? (review.pending?.find(({ id }) => id === mode.id) ?? review.pending?.[0]) : undefined
  // Un spot borrado o de una cuenta cerrada deja de ser una parada.
  const chosen = mode.kind === 'route' ? mode.ids.flatMap((id) => spots.find((spot) => spot.id === id) ?? []) : null
  const stops = chosen && shortestOrder(chosen, here)
  const route = stops && stops.map(({ id }) => id)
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

  function toggleStop(id: string) {
    const ids = (chosen ?? []).map((spot) => spot.id)
    if (ids.includes(id)) setMode({ kind: 'route', ids: ids.filter((other) => other !== id) })
    else if (ids.length < MAX_STOPS) setMode({ kind: 'route', ids: [...ids, id] })
    else setNotice(`You can choose up to ${MAX_STOPS} spots.`)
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

  function openReview() {
    select(null)
    setListOpen(false)
    setMode({ kind: 'review' })
    void review.reload()
  }

  /** Si la propuesta ya no estaba en revisión, se explica y se sigue con las demás. */
  async function decide(action: () => Promise<void>, done: string) {
    try {
      await action()
      setNotice(done)
      await reload()
    } catch (error) {
      if (!(error instanceof UserError)) throw error
      setNotice(error.message)
    }
  }

  /** Proponer o dejar de proponer un spot propio. Aunque falle, puede haber cambiado en el servidor. */
  async function changeProposal(action: () => Promise<void>) {
    try {
      await action()
    } catch (error) {
      if (error instanceof UserError) await reload()
      throw error
    }
    await Promise.all([reload(), review.reload()])
  }

  async function retire(service: AccountService, id: string, rejection: Rejection) {
    await service.review.retire(id, rejection)
    select(null)
    // El catálogo tarda unos minutos en enterarse.
    setRetired((ids) => [...ids, id])
    setNotice('Removed. It can take a few minutes to disappear for everyone.')
    await reload()
  }

  async function addPhoto(service: AccountService, spot: Spot, photo: Photo) {
    setNotice(null)
    const id = await service.photos.add(spot.id, photo)
    setPhotos((all) => ({ ...all, [spot.id]: [...(all[spot.id] ?? spot.photos ?? []), id] }))
    setNotice('Photo added. It can take a few minutes to appear for everyone.')
  }

  async function removePhoto(service: AccountService, spot: Spot, id: string) {
    await service.photos.remove(id)
    setPhotos((all) => ({ ...all, [spot.id]: (all[spot.id] ?? spot.photos ?? []).filter((other) => other !== id) }))
    setNotice('Photo removed. It can take a few minutes to disappear for everyone.')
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
      <main className={listOpen || accountOpen || watching ? 'stage list-open' : 'stage'}>
        <SpotMap
          theme={theme}
          spots={
            reviewing
              ? [...publicSpots, ...(review.pending ?? []).map(({ spot }) => spot)]
              : mode.kind === 'form' && mode.correcting
                ? publicSpots
                : // Las paradas no desaparecen del mapa al filtrar.
                  [...visible, ...(stops ?? []).filter((stop) => !visible.includes(stop))]
          }
          selectedId={reviewing ? (proposal?.spot.id ?? null) : (selected?.id ?? null)}
          overlay={card}
          behindPanel={reviewing}
          picking={placing}
          draft={mode.kind === 'form' ? mode.position : null}
          onSelect={(id) => {
            if (route) return toggleStop(id)
            if (mode.kind === 'videos') setMode(BROWSE)
            if (!reviewing) return select(id)
            const chosen = review.pending?.find(({ spot }) => spot.id === id)
            if (chosen) setMode({ kind: 'review', id: chosen.id })
          }}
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
            if ((mode.kind === 'account' || mode.kind === 'videos') && isNarrow()) setMode(BROWSE)
          }}
          onCenterChange={setCenter}
          onUserMove={setHere}
          route={route}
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
        {stops && (
          <div className="hint">
            <p role="status">{routeHint(stops, here !== null)}</p>
          </div>
        )}
        {mode.kind === 'browse' && !accountOpen && (
          <button
            type="button"
            className="plan-route"
            onClick={() => {
              select(null)
              setListOpen(false)
              setMode({ kind: 'route', ids: [] })
            }}
          >
            <Icon name="route" />
            Plan route
          </button>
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
              const { lat, lng } = shown
              setMode({ kind: 'form', initial: toDraft(shown), position: { lat, lng }, editing: shown })
            }}
            onDelete={() => void removeSelected(shown.id)}
            suggestion={
              accounts && shown.inAccount
                ? {
                    nearby: findNearby(shown, publicSpots),
                    onSend: () => changeProposal(() => accounts.spots.propose(shown.id)),
                    onWithdraw: () => changeProposal(() => accounts.spots.withdraw(shown.id)),
                  }
                : undefined
            }
            photoTools={
              accounts && isAdmin && shown.source === 'curated'
                ? {
                    onAdd: (photo) => addPhoto(accounts, shown, photo),
                    onRemove: (id) => removePhoto(accounts, shown, id),
                  }
                : undefined
            }
            onRetire={
              accounts && isAdmin && isSuggested(shown) ? (rejection) => retire(accounts, shown.id, rejection) : undefined
            }
          />
        )}
      </main>
      <aside className={listOpen || accountOpen || watching || reviewing || mode.kind === 'form' ? 'panel open' : 'panel'}>
        <AppMenu badge={waiting > 0}>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
          {!placing && !accountOpen && !reviewing && !route && (
            <button
              type="button"
              className="videos-button"
              aria-label="Videos"
              title="Videos"
              aria-pressed={watching}
              onClick={() => {
                select(null)
                setListOpen(false)
                setMode(watching ? BROWSE : { kind: 'videos' })
              }}
            >
              <Icon name="play" />
              <span className="menu-only">Videos</span>
            </button>
          )}
          {accounts && !placing && !accountOpen && !reviewing && !route && (
            <button type="button" className="account-button" onClick={() => setMode({ kind: 'account' })}>
              <Icon name="person" />
              {accountState.account.kind !== 'ready' ? 'Sign in' : waiting > 0 ? `Account (${waiting})` : 'Account'}
            </button>
          )}
        </AppMenu>
        {(mode.kind === 'browse' || route) && !accountOpen && <SheetHandle open={listOpen} onChange={setListOpen} />}
        {mode.kind === 'form' ? (
          <SpotForm
            key={mode.correcting?.id ?? mode.editing?.id ?? 'new'}
            initial={mode.initial}
            position={mode.position}
            title={mode.correcting ? 'Correct suggestion' : mode.editing ? 'Edit spot' : 'Add spot'}
            note={mode.correcting && 'These changes are published when you approve the suggestion.'}
            inAccount={mode.editing ? mode.editing.inAccount : signedIn}
            onSubmit={async (draft) => {
              if (!mode.correcting) return save(draft, mode.editing)
              review.correct(mode.correcting.id, draft)
              setMode({ kind: 'review', id: mode.correcting.id })
            }}
            onCancel={() => setMode(mode.correcting ? { kind: 'review', id: mode.correcting.id } : BROWSE)}
          />
        ) : reviewing ? (
          <ReviewPanel
            pending={review.pending}
            failed={review.failed}
            current={proposal}
            nearby={proposal && findNearby(proposal.spot, publicSpots)}
            onRetry={review.reload}
            onChoose={(id) => setMode({ kind: 'review', id })}
            onEdit={() => {
              if (!proposal) return
              const { lat, lng } = proposal.spot
              setMode({ kind: 'form', initial: toDraft(proposal.spot), position: { lat, lng }, correcting: proposal })
            }}
            onApprove={async () => {
              if (proposal) {
                await decide(
                  () => review.approve(proposal.id, toDraft(proposal.spot)),
                  'Approved. It will be on the public map in a few minutes.',
                )
              }
            }}
            onReject={async (rejection) => {
              if (proposal) await decide(() => review.reject(proposal.id, rejection), 'Rejected. Whoever suggested it will see the reason.')
            }}
            onClose={() => setMode(BROWSE)}
          />
        ) : accountOpen ? (
          <AccountPanel state={accountState} onClose={() => setMode(BROWSE)}>
            {isAdmin && (
              <button type="button" className="primary" onClick={openReview}>
                {waiting > 0 ? `Review suggestions (${waiting})` : 'Review suggestions'}
              </button>
            )}
            {onlyHere.length > 0 && (
              <ImportSpots count={onlyHere.length} busy={importing} onImport={() => void importAll()} />
            )}
          </AccountPanel>
        ) : watching ? (
          <VideoList load={videos} onClose={() => setMode(BROWSE)} />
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
                onSelect={route ? toggleStop : select}
                route={route}
              />
            )}
            <div className="dock">
              {stops ? (
                <>
                  <button type="button" className="cancel" onClick={() => setMode(BROWSE)}>
                    Cancel
                  </button>
                  {stops.length > 0 ? (
                    <a className="button primary" href={routeUrl(stops, here !== null)} target="_blank" rel="noreferrer">
                      {`Open in Google Maps (${stops.length})`}
                    </a>
                  ) : (
                    <button type="button" className="primary" disabled>
                      Open in Google Maps
                    </button>
                  )}
                </>
              ) : mode.kind === 'picking' ? (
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
