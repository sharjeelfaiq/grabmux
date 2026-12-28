import { formatBytes } from '@shared/common/format-bytes'
import { useAppStore } from '@shared/ui/app/app-store'
import { between } from '@shared/ui/common/between'
import { create } from 'zustand'
import { useHistoryList } from './history-list'
import { useHistoryStore } from './history-store'
import type { historyEntries } from './history-view'

type Entry = ReturnType<typeof historyEntries>[number]
type Key = Entry['key']

interface ChoiceStore {
  /** The keys of the saved and failed videos under Saved that belong together now. None means that nobody chooses. */
  chosen: ReadonlySet<Key>
  /** The one that was pressed last, from which Shift goes on. */
  last: Key | null
  choose: (chosen: Iterable<Key>) => void
  toggle: (key: Key) => void
  /** Adds all from the one that was pressed last up to this one. */
  reach: (keys: readonly Key[], key: Key) => void
  end: () => void
}

/** In the menu of a video. */
export const SELECT = 'Select'
/** Its button says only All, like the first of the filters above the list. */
export const CHOOSE_ALL = 'Choose all'
const NONE = { chosen: new Set<Key>(), last: null }

export const useChoiceStore = create<ChoiceStore>((set, get) => ({
  ...NONE,
  choose: (chosen) => set({ chosen: new Set(chosen) }),
  toggle: (key) => {
    const chosen = new Set(get().chosen)
    if (!chosen.delete(key)) chosen.add(key)
    set({ chosen, last: key })
  },
  reach: (keys, key) => {
    const { chosen, last } = get()
    set({ chosen: new Set([...chosen, key, ...between(keys, last ?? key, key)]), last: key })
  },
  end: () => set(NONE),
}))

export const useIsChoosing = (): boolean => useChoiceStore(({ chosen }) => chosen.size > 0)
export const useIsChosen = (key: Key): boolean => useChoiceStore(({ chosen }) => chosen.has(key))

/** The numbers of the saved videos among them. */
export const savedAmong = (chosen: Iterable<Key>): number[] =>
  [...chosen].flatMap((key) => (key.startsWith('saved-') ? Number(key.slice(6)) : []))

// What leaves the list is not chosen any more.
useHistoryStore.subscribe(({ items, failed }, before) => {
  const { chosen, choose } = useChoiceStore.getState()
  if (chosen.size === 0 || (items === before.items && failed === before.failed)) return
  const there = new Set([
    ...(items ?? []).map(({ id }) => `saved-${id}`),
    ...failed.map(({ id }) => `failed-${id}`),
  ])
  const left = [...chosen].filter((key) => there.has(key))
  if (left.length < chosen.size) choose(left)
})
// Nobody remembers on another page what was chosen here.
useAppStore.subscribe(({ page, part }, before) => {
  if (page !== before.page || part !== before.part) useChoiceStore.getState().end()
})

/** The line about what is chosen, and what can be done with it. Null while nobody chooses. */
export function useChoice() {
  const { chosen, choose, end } = useChoiceStore()
  const { items, failed, problem, remove, askToDelete, openSeveral } = useHistoryStore()
  const { entries } = useHistoryList()
  if (chosen.size === 0) return null
  const saved = (items ?? []).filter(({ id }) => chosen.has(`saved-${id}`))
  /** Those that have a file. The others can only leave the list. */
  const there = saved.filter(({ bytes }) => bytes !== null)
  const notSaved = failed.filter(({ id }) => chosen.has(`failed-${id}`))
  const ids = there.map(({ id }) => id)
  const seen = entries.filter(({ key }) => chosen.has(key)).length
  const without = chosen.size - there.length
  const bytes = there.reduce((sum, item) => sum + item.bytes!, 0)
  return {
    text: [
      `${chosen.size} chosen`,
      there.length > 0 && formatBytes(bytes),
      chosen.size > seen && `${chosen.size - seen} not in view`,
    ]
      .filter(Boolean)
      .join(', '),
    note:
      without === 0
        ? null
        : there.length > 0
          ? `${without} of them can only be removed from the list.`
          : without === 1
            ? 'Without a file, this can only be removed from the list.'
            : 'Without files, these can only be removed from the list.',
    /** The page says it at its top, which may be out of view. */
    problem,
    saved,
    there,
    ids,
    showInFolder: () => void openSeveral(ids, 'show'),
    askToDelete: () => askToDelete(there),
    removeAll: () =>
      void remove(
        saved.map(({ id }) => id),
        notSaved.map(({ id }) => id),
      ),
    /** Null when there is nothing more to choose. */
    all: seen < entries.length ? () => choose([...chosen, ...entries.map(({ key }) => key)]) : null,
    end,
  }
}
