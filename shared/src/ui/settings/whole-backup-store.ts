import '@shared/ui/common/grabmux'
import type { BackupWorkState, RestoreContent } from '@shared/api'
import { create } from 'zustand'
import { useHistoryStore } from '@shared/ui/saved/history-store'

interface WholeBackupStore {
  /** Null until it was asked for. */
  work: BackupWorkState | null
  /** While a picker is open or a backup is looked at. */
  isBusy: boolean
  /** Until the backup that the user chooses was looked at, which can take a while in the cloud. */
  isOpening: boolean
  /** The backup that the user is asked about. */
  opened: RestoreContent | null
  /** Why a backup could not be opened. */
  problem: string | null
  load: () => Promise<void>
  chooseFolder: (isInDrive?: boolean) => Promise<void>
  start: () => Promise<void>
  stop: () => Promise<void>
  open: (more?: boolean) => Promise<void>
  restore: () => Promise<void>
  /** The user does not want the backup that was opened. */
  close: () => Promise<void>
}

const NOT_DONE = 'This did not work. Try again.'
const EVERY_MS = 1000

export const isRunning = (work: BackupWorkState | null): boolean =>
  work?.step === 'looking' || work?.step === 'copying'

export const useWholeBackup = create<WholeBackupStore>((set, get) => {
  let timer: ReturnType<typeof setTimeout> | undefined

  /** Asks again while something runs, also after the user has left the page. */
  const take = async (ask: Promise<BackupWorkState>) => {
    clearTimeout(timer)
    const before = get().work
    const work = await ask.catch(() => null)
    if (work) set({ work })
    // Without an answer it may still run.
    if (isRunning(work ?? before))
      timer = setTimeout(() => void take(grabmux.getBackupWork()), EVERY_MS)
    else if (work?.what === 'restore' && isRunning(before)) await useHistoryStore.getState().load()
  }
  const once = async (ask: () => Promise<unknown>) => {
    if (get().isBusy) return
    set({ isBusy: true, problem: null })
    await ask().catch(() => set({ problem: NOT_DONE }))
    set({ isBusy: false })
  }

  return {
    work: null,
    isBusy: false,
    isOpening: false,
    opened: null,
    problem: null,
    load: () => take(grabmux.getBackupWork()),
    chooseFolder: (isInDrive = false) =>
      once(() => take(grabmux.chooseBackupFolder({ drive: isInDrive }))),
    start: () => once(() => take(grabmux.startBackup())),
    stop: () => take(grabmux.stopBackup()),
    open: (more = false) =>
      once(async () => {
        set({ isOpening: true })
        const reply = await grabmux.openRestore({ more }).finally(() => set({ isOpening: false }))
        if (reply.status === 'refused') set({ opened: null, problem: reply.message })
        if (reply.status === 'ok') set({ opened: reply })
      }),
    restore: async () => {
      set({ opened: null, problem: null })
      await take(grabmux.startRestore())
    },
    close: async () => {
      // A dialog that goes away after Restore must not stop what has just begun.
      if (!get().opened) return
      set({ opened: null })
      await take(grabmux.stopBackup())
    },
  }
})
