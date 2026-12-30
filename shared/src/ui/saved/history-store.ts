import '@shared/ui/common/grabmux'
import type { FailedList, HistoryList, OpenAction, QueueState, RememberedList } from '@shared/api'
import { create } from 'zustand'
import { notDeletedText } from './delete-texts'
import { WHOLE_HISTORY, type HistoryFilter, type HistoryView } from './history-view'
import { useUndoStore } from '@shared/ui/common/undo-store'

/** A saved video, also one that the history does not show any more. */
export type SavedFile = HistoryList[number] | RememberedList[number]

interface HistoryStore {
  /** Null until the backend has answered. */
  items: HistoryList | null
  /** Saved ones that the user took out of the list. */
  remembered: RememberedList
  forgetRemembered: () => Promise<void>
  /** Downloads that failed for good. */
  failed: FailedList
  filter: HistoryFilter
  show: (filter: HistoryFilter) => void
  view: HistoryView
  changeView: (change: Partial<HistoryView>) => void
  /** Those whose files the user wants to delete, until they are sure. */
  deleting: HistoryList | null
  askToDelete: (items: HistoryList | null) => void
  deleteFiles: () => Promise<void>
  /** The one that gets another name, until the user is done. */
  renaming: HistoryList[number] | null
  /** Why it still has its old name. */
  renameProblem: string | null
  askForName: (item: HistoryList[number] | null) => void
  rename: (name: string) => Promise<void>
  problem: string | null
  load: () => Promise<void>
  /** The number is that of one file, for a video that was split. */
  open: (saved: SavedFile, action: OpenAction, index?: number) => Promise<void>
  /** Also downloads that failed, in one step. */
  remove: (ids: readonly number[], failedIds?: readonly number[]) => Promise<void>
  clear: () => Promise<void>
  /** Shows the files of several in their folders, or drags them into another program. */
  openSeveral: (ids: number[], action: 'show' | 'drag') => Promise<void>
  /**
   * Who removes a failed video from the queue does not want to see it among the saved ones. Undo
   * brings back the one in the queue, which is the only one that was shown.
   */
  forgetFailed: (videoId: string) => Promise<void>
  /** Saves it with the same choices as before, through the queue. */
  retry: (id: number) => Promise<void>
}

const FAILED = 'The history could not be used. Close Grabmux, open it and try again.'

export const useHistoryStore = create<HistoryStore>((set, get) => {
  grabmux.onDownloadEvent((event) => {
    if (event.type === 'finished' || event.type === 'failed') void useHistoryStore.getState().load()
  })
  let failedBefore = ''
  grabmux.onQueueChange((queue) => {
    const failed = failedIn(queue)
    if (failed !== failedBefore) void useHistoryStore.getState().load()
    failedBefore = failed
  })

  /** Counts what the user took out or brought back. */
  let changes = 0

  /** Answers whether it worked. */
  const change = async (ask: () => Promise<Lists>): Promise<boolean> => {
    try {
      const lists = await ask()
      changes++
      set({ ...lists, problem: null })
      return true
    } catch {
      set({ problem: FAILED })
      return false
    }
  }
  /** The user can have them back for a moment. */
  const takeOut = async (removed: { title: string }[], ask: () => Promise<Lists>) => {
    if (!(await change(ask)) || removed.length === 0) return
    const undo = () =>
      change(async () => ({
        items: await grabmux.restoreHistory(),
        failed: await grabmux.getFailed(),
        remembered: await grabmux.getRemembered(),
      }))
    useUndoStore
      .getState()
      .offer({ from: 'history', titles: removed.map(({ title }) => title), undo })
  }
  const load = async () =>
    void (await change(async () => {
      for (;;) {
        const before = changes
        const [items, failed, remembered] = await Promise.all([
          grabmux.getHistory(),
          grabmux.getFailed(),
          grabmux.getRemembered(),
        ])
        // What was taken out meanwhile may still be in this answer.
        if (before === changes) return { items, failed, remembered }
      }
    }))

  return {
    items: null,
    failed: [],
    remembered: [],
    forgetRemembered: async () => {
      await change(async () => ({ remembered: await grabmux.clearRemembered() }))
    },
    filter: 'all',
    show: (filter) => set({ filter }),
    view: WHOLE_HISTORY,
    changeView: (change) => set(({ view }) => ({ view: { ...view, ...change } })),
    deleting: null,
    askToDelete: (deleting) => set({ deleting }),
    deleteFiles: async () => {
      const { deleting } = get()
      set({ deleting: null })
      if (!deleting) return
      const ids = deleting.map(({ id }) => id)
      const problem = await grabmux.deleteSavedFiles({ ids }).then(
        (stay) => notDeletedText(deleting, stay),
        () => FAILED,
      )
      await load()
      if (problem) set({ problem })
    },
    renaming: null,
    renameProblem: null,
    askForName: (renaming) => set({ renaming, renameProblem: null }),
    rename: async (name) => {
      const { renaming } = get()
      if (!renaming) return
      const renameProblem = await grabmux.renameSaved({ id: renaming.id, name }).catch(() => FAILED)
      await load()
      set(renameProblem === null ? { renaming: null, renameProblem } : { renameProblem })
    },
    problem: null,
    load,
    forgetFailed: async (videoId) => {
      await change(async () => {
        // The page may not know yet that it failed.
        const item = (await grabmux.getFailed()).find((one) => one.videoId === videoId)
        if (!item) return {}
        const failed = await grabmux.removeFailed({ ids: [item.id] })
        await grabmux.forgetRemoved({ from: 'history' })
        return { failed }
      })
    },
    open: async (saved, action, index) => {
      const problem =
        'id' in saved
          ? await grabmux.openFromHistory({ id: saved.id, action, index })
          : await grabmux.openRemembered({ videoId: saved.videoId, action })
      // A file that has just disappeared is marked in the list.
      await load()
      if (problem) set({ problem })
    },
    openSeveral: async (ids, action) => {
      const problem = await grabmux.openSeveral({ ids, action })
      await load()
      if (problem) set({ problem })
    },
    remove: (wanted, wantedFailed = []) => {
      const [saved, notSaved] = [new Set(wanted), new Set(wantedFailed)]
      const items = get().items?.filter(({ id }) => saved.has(id)) ?? []
      const failed = get().failed.filter(({ id }) => notSaved.has(id))
      return takeOut([...items, ...failed], async () => ({
        ...(items.length > 0 && {
          items: await grabmux.removeFromHistory({ ids: items.map(({ id }) => id) }),
          remembered: await grabmux.getRemembered(),
        }),
        ...(failed.length > 0 && {
          failed: await grabmux.removeFailed({ ids: failed.map(({ id }) => id) }),
        }),
      }))
    },
    clear: () =>
      takeOut([...(get().items ?? []), ...get().failed], async () => ({
        items: await grabmux.clearHistory(),
        failed: [],
        remembered: await grabmux.getRemembered(),
      })),
    retry: async (id) => {
      if (!(await grabmux.retryFailed({ id }).catch(() => false))) await load()
    },
  }
})

/** What an answer of the backend changes. */
type Lists = Partial<Pick<HistoryStore, 'items' | 'failed' | 'remembered'>>

const failedIn = ({ items }: QueueState): string =>
  items.flatMap(({ id, state }) => (state === 'failed' ? id : [])).join()
