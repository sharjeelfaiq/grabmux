import { useHistoryStore } from '@shared/ui/history-store'
import { create } from 'zustand'
import engine, { type StatusApp, type StatusFile } from '../../modules/grabmux-engine'

type Found = Awaited<ReturnType<typeof engine.listStatuses>>
type Save = (status: StatusFile) => Promise<string | null>

let save: Save = () => Promise.resolve(null)
/** Told once by the start of the app, because only Android can do this. */
export const setSaveStatus = (use: Save): void => void (save = use)

interface StatusStore {
  isOpen: boolean
  /** Which kinds of WhatsApp are on this phone. */
  apps: StatusApp[]
  app: StatusApp
  /** Null while the folder is read. */
  found: Found | null
  /** The user chose a folder of something else. */
  isWrongFolder: boolean
  /** The addresses of those with a tick. */
  ticked: string[]
  isSaving: boolean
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
  tick: (uri: string) => void
  saveTicked: () => Promise<void>
}

const NOTHING = { ticked: [], note: null, problem: null, isWrongFolder: false }

export const useStatusStore = create<StatusStore>((set, get) => ({
  isOpen: false,
  apps: [],
  app: 'com.whatsapp',
  found: null,
  isSaving: false,
  ...NOTHING,
  lookForApps: async () => {
    const apps = await engine.statusApps().catch((): StatusApp[] => [])
    set({ apps, app: apps.includes(get().app) ? get().app : (apps[0] ?? 'com.whatsapp') })
  },
  open: async () => {
    set({ isOpen: true, found: null, ...NOTHING })
    await get().lookForApps()
    await get().read()
  },
  close: () => set({ isOpen: false, found: null, ...NOTHING }),
  show: async (app) => {
    set({ app, found: null, ...NOTHING })
    await get().read()
  },
  read: async () => {
    const { app } = get()
    const found = await engine.listStatuses(app).catch(() => ({ state: 'missing' }) as const)
    if (get().app !== app || !get().isOpen) return
    const uris = found.state === 'found' ? found.items.map(({ uri }) => uri) : []
    set({ found, ticked: get().ticked.filter((uri) => uris.includes(uri)) })
  },
  chooseFolder: async () => {
    const isRight = await engine.pickStatusFolder(get().app).catch(() => null)
    set({ isWrongFolder: isRight === false })
    if (isRight) await get().read()
  },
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
      const reason = await save(status)
      problem ??= reason
      if (reason === null) {
        count++
        set({ ticked: get().ticked.filter((uri) => uri !== status.uri) })
      }
    }
    set({ isSaving: false, problem, note: count > 0 ? savedText(count) : null })
    await Promise.all([useHistoryStore.getState().load(), get().read()])
  },
}))

const savedText = (count: number) =>
  count === 1 ? 'Saved 1 file. It is under Saved.' : `Saved ${count} files. They are under Saved.`
