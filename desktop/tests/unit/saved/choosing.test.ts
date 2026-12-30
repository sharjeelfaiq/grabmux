import { beforeEach, expect, it, vi } from 'vitest'
import type { FailedList, GrabmuxApi, HistoryList } from '@shared/api'

// What several chosen videos have in common in both apps. Clicks and fingers are tried in the apps themselves.
const saved = (id: number, bytes: number | null = 1024 ** 2) =>
  ({
    ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
    ...{ file: `C:\\${id}.mp4`, finishedAt: 1000 - id, durationSeconds: 60, bytes },
  }) as HistoryList[number]
const refused = {
  ...{ id: 1, videoId: 'refused_1', title: 'Refused' },
  ...{ quality: { kind: 'best' }, failedAt: 1, failure: 'refused' },
} as unknown as FailedList[number]

let items: HistoryList
let failed: FailedList
const api = {
  onDownloadEvent: vi.fn(),
  onQueueChange: vi.fn(),
  getHistory: () => Promise.resolve(items),
  getFailed: () => Promise.resolve(failed),
  getRemembered: () => Promise.resolve([]),
  getCollections: () => Promise.resolve([]),
  removeFromHistory: vi.fn<GrabmuxApi['removeFromHistory']>(({ ids }) => {
    items = items.filter(({ id }) => !ids.includes(id))
    return Promise.resolve(items)
  }),
  removeFailed: vi.fn<GrabmuxApi['removeFailed']>(() => Promise.resolve((failed = []))),
  deleteSavedFiles: vi.fn<GrabmuxApi['deleteSavedFiles']>(),

  forgetRemoved: () => Promise.resolve(null),
}
async function stores() {
  const all = {
    ...(await import('@shared/ui/app/app-store')),
    ...(await import('@shared/ui/common/undo-store')),
    ...(await import('@shared/ui/saved/choice-store')),
    ...(await import('@shared/ui/saved/history-store')),
  }
  await all.useHistoryStore.getState().load()
  return { ...all, chosen: () => [...all.useChoiceStore.getState().chosen] }
}
beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  items = [1, 2, 3, 4, 5].map((id) => saved(id))
  failed = [refused]
  globalThis.grabmux = api as unknown as GrabmuxApi
})
const KEYS = ['saved-1', 'saved-2', 'saved-3', 'saved-4', 'saved-5'] as const

it('adds and takes out one, and reaches from the last one in both directions', async () => {
  const { useChoiceStore, chosen } = await stores()
  const { toggle, reach, end } = useChoiceStore.getState()
  toggle('saved-3')
  reach(KEYS, 'saved-5')
  expect(chosen()).toEqual(['saved-3', 'saved-5', 'saved-4'])
  toggle('saved-4')
  reach(KEYS, 'saved-1')
  expect(chosen().sort()).toEqual([...KEYS])
  end()
  // Without one before it, there is nothing to reach from.
  reach(KEYS, 'saved-2')
  expect(chosen()).toEqual(['saved-2'])
})

it('removes saved and failed ones in one step, with one Undo, and nobody chooses any more', async () => {
  const { useChoiceStore, useHistoryStore, useUndoStore, chosen } = await stores()
  useChoiceStore.getState().choose(['saved-1', 'saved-4', 'failed-1'])
  await useHistoryStore.getState().remove([1, 4], [1])
  expect(api.removeFromHistory).toHaveBeenCalledExactlyOnceWith({ ids: [1, 4] })
  expect(api.removeFailed).toHaveBeenCalledExactlyOnceWith({ ids: [1] })
  expect(useUndoStore.getState().removal?.titles).toEqual(['Kites 1', 'Kites 4', 'Refused'])
  expect(chosen()).toEqual([])
})

it('keeps only those chosen whose files could not be deleted, and says which', async () => {
  const { useChoiceStore, useHistoryStore, chosen } = await stores()
  useChoiceStore.getState().choose(['saved-1', 'saved-2', 'saved-3'])
  api.deleteSavedFiles.mockImplementation(() => {
    items = items.filter(({ id }) => id !== 1 && id !== 3)
    return Promise.resolve([{ id: 2, problem: 'Another program uses it.' }])
  })
  useHistoryStore.getState().askToDelete(items.slice(0, 3))
  await useHistoryStore.getState().deleteFiles()
  expect(api.deleteSavedFiles).toHaveBeenCalledExactlyOnceWith({ ids: [1, 2, 3] })
  expect(useHistoryStore.getState().problem).toBe(
    '2 videos deleted, 1 of them was not. “Kites 2”: Another program uses it.',
  )
  expect(chosen()).toEqual(['saved-2'])
})

it('stays quick with 2,000 videos', async () => {
  items = Array.from({ length: 2000 }, (_, index) => saved(index + 1))
  const { useChoiceStore, useHistoryStore, chosen } = await stores()
  const keys = items.map(({ id }) => `saved-${id}` as const)
  const start = performance.now()
  useChoiceStore.getState().toggle(keys[0]!)
  for (let at = 1; at < 200; at++) useChoiceStore.getState().reach(keys, keys[at * 10]!)
  expect(performance.now() - start).toBeLessThan(1000)
  await useHistoryStore.getState().load()
  expect(chosen()).toHaveLength(1991)
})

it('ends on another part of the app', async () => {
  const { useAppStore, useChoiceStore, chosen } = await stores()
  useChoiceStore.getState().toggle('saved-1')
  useAppStore.getState().openPart('downloading')
  expect(chosen()).toEqual([])
})

it('asks once, with the number and the size of all', async () => {
  const { deleteTexts, notDeletedText } = await import('@shared/ui/saved/delete-texts')
  expect(deleteTexts([saved(1), saved(2)])).toMatchObject({
    title: 'Delete these 2 files?',
    name: expect.stringMatching(/^2 videos \(2 files, 2(\.0)? MB\)$/) as string,
  })
  const five = [1, 2, 3, 4, 5].map((id) => saved(id))
  const stay = five.map(({ id }) => ({ id, problem: id < 5 ? 'Gone.' : 'In use.' }))
  expect(notDeletedText(five, stay)).toBe(
    '0 videos deleted, 5 of them were not. “Kites 1”, “Kites 2”, “Kites 3”, 1 more: Gone. “Kites 5”: In use.',
  )
  expect(notDeletedText(five, [])).toBeNull()
})
