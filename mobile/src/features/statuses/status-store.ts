import type { HistoryList } from '@shared/api'
import { STATUS_FAILED, statusId } from '@shared/facts/statuses/status'
import type { STATUS_FILTERS } from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { create } from 'zustand'
import engine, { type StatusApp, type StatusFile } from '../../../modules/grabmux-engine'
import { saveStatus } from './save-status'

type Found = Awaited<ReturnType<typeof engine.listStatuses>>

type Kind = (typeof STATUS_FILTERS)[number]['value']
/** How many are drawn at first, and with each press on Show more. */
const STEP = 30

interface StatusStore {
  isOpen: boolean
  /** Which kinds of WhatsApp are on this phone. */
  apps: StatusApp[]
  app: StatusApp
  /** Null while the folder is read for the first time. */
  found: Found | null
  /** The user chose a folder of something else. */
  isWrongFolder: boolean
  /** What the user wants to see. It stays until the app is closed. */
  kind: Kind
  /** How many of them are drawn. */
  count: number
  /** The addresses of those with a tick, also of those that the filter leaves out. */
  ticked: string[]
  isSaving: boolean
  /** The one that is open on the whole screen and is being copied. */
  savingOne: string | null
  /** What was saved, and what went wrong. */
  note: string | null
  problem: string | null
  /** Looks which apps there are. Their folders are read only while the page is open. */
  lookForApps: () => Promise<void>
  open: () => Promise<void>
  close: () => void
  show: (app: StatusApp) => Promise<void>
  read: () => Promise<void>
  chooseFolder: () => Promise<void>
  chooseKind: (kind: Kind) => void
  showMore: () => void
  tick: (uri: string) => void
  /** Exactly these. */
  setTicks: (uris: Iterable<string>) => void
  clearTicks: () => void
  saveTicked: () => Promise<void>
  /** Saves only this one, whatever is ticked. Answers with a problem or null. */
  saveOne: (uri: string) => Promise<string | null>
}

const UNTOUCHED = { ticked: [], note: null, problem: null, isWrongFolder: false }
/** How far down the user was before they opened a status or another part. */
export const statusPlace = { y: 0 }
/** Counts the reads, so that an older listing that ends later cannot overwrite a newer one. */
let readsSent = 0

export const useStatusStore = create<StatusStore>((set, get) => ({
  isOpen: false,
  apps: [],
  app: 'com.whatsapp',
  found: null,
  kind: 'all',
  isSaving: false,
  savingOne: null,
  count: STEP,
  ...UNTOUCHED,
  lookForApps: async () => {
    const apps = await engine.statusApps().catch((): StatusApp[] => [])
    set({ apps, app: apps.includes(get().app) ? get().app : (apps[0] ?? 'com.whatsapp') })
  },
  open: async () => {
    // Those of the last time stay until the folder was read again, and so does the place among them.
    set({ isOpen: true, ...UNTOUCHED })
    await get().lookForApps()
    await get().read()
  },
  close: () => set({ isOpen: false, ...UNTOUCHED }),
  show: async (app) => {
    statusPlace.y = 0
    set({ app, found: null, count: STEP, ...UNTOUCHED })
    await get().read()
  },
  read: async () => {
    const { app } = get()
    const sent = ++readsSent
    const found = await engine.listStatuses(app).catch(() => ({ state: 'failed' }) as const)
    if (sent !== readsSent || get().app !== app || !get().isOpen) return
    const uris = found.state === 'found' ? found.items.map(({ uri }) => uri) : []
    // WhatsApp removed the last one of the chosen kind. Without this, a new one would hide the others.
    const isGone = hasBothKinds(get().found) && found.state === 'found' && !hasBothKinds(found)
    set({
      found,
      ticked: get().ticked.filter((uri) => uris.includes(uri)),
      ...(isGone && { kind: 'all' }),
    })
  },
  chooseFolder: async () => {
    const isRight = await engine.pickStatusFolder(get().app).catch(() => null)
    set({ isWrongFolder: isRight === false })
    if (isRight) await get().read()
  },
  chooseKind: (kind) => set({ kind, count: STEP }),
  showMore: () => set({ count: get().count + STEP }),
  setTicks: (uris) => set({ ticked: [...uris], note: null }),
  clearTicks: () => set({ ticked: [] }),
  tick: (uri) => {
    const { ticked } = get()
    set({
      ticked: ticked.includes(uri) ? ticked.filter((one) => one !== uri) : [...ticked, uri],
      note: null,
    })
  },
  saveTicked: async () => {
    const { found, ticked, isSaving } = get()
    if (isSaving || found?.state !== 'found') return
    set({ isSaving: true, note: null, problem: null })
    let count = 0
    let problem: string | null = null
    for (const status of found.items.filter(({ uri }) => ticked.includes(uri))) {
      const reason = await saveStatus(status)
      problem ??= reason
      if (reason === null) {
        count++
        set({ ticked: get().ticked.filter((uri) => uri !== status.uri) })
      }
    }
    set({ isSaving: false, problem, note: count > 0 ? savedText(count) : null })
    await Promise.all([useHistoryStore.getState().load(), get().read()])
  },
  saveOne: async (uri) => {
    const { found, isSaving } = get()
    const status = found?.state === 'found' && found.items.find((one) => one.uri === uri)
    if (isSaving) return null
    // The folder could not be read the last time.
    if (!status) return STATUS_FAILED
    set({ isSaving: true, savingOne: uri })
    const problem = await saveStatus(status)
    await Promise.all([useHistoryStore.getState().load(), get().read()])
    // Only now is it known as saved, so that nobody can save it twice by accident.
    set({ isSaving: false, savingOne: null })
    return problem
  },
}))

export const isVideo = ({ type }: StatusFile): boolean => type.startsWith('video/')

/** The one in the history with this name, if its file is still there. */
export const savedStatus = (saved: HistoryList | null, name: string) =>
  saved?.find(({ videoId, bytes }) => videoId === statusId(name) && bytes !== null)

/** Otherwise there is nothing to filter. */
export const hasBothKinds = (found: Found | null): boolean =>
  found?.state === 'found' && found.items.some(isVideo) && !found.items.every(isVideo)

/** Those that the filter lets through, with the newest first. */
export function wantedStatuses({ found, kind }: Pick<StatusStore, 'found' | 'kind'>): StatusFile[] {
  if (found?.state !== 'found') return []
  if (kind === 'all' || !hasBothKinds(found)) return found.items
  return found.items.filter((status) => isVideo(status) === (kind === 'video'))
}

/** How many have a tick and are not drawn now. */
export function hiddenTicks(
  state: Pick<StatusStore, 'found' | 'kind' | 'count' | 'ticked'>,
): number {
  const drawn = wantedStatuses(state).slice(0, state.count)
  return state.ticked.filter((uri) => !drawn.some((status) => status.uri === uri)).length
}

export const savedText = (count: number) =>
  count === 1 ? 'Saved 1 file. It is under Saved.' : `Saved ${count} files. They are under Saved.`
