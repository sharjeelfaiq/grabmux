import type { HistoryList } from '@shared/api'
import type { NotDeleted } from '@shared/saved-api'
import { WHOLE_HISTORY } from '@shared/ui/saved/history-view'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'

const deleteSavedFiles = jest.fn(() => Promise.resolve<NotDeleted[]>([]))
let items: HistoryList = []
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    onSending: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    getCollections: () => Promise.resolve([]),
    getHistory: () => Promise.resolve(items),
    getFailed: () => Promise.resolve([]),
    getRemembered: () => Promise.resolve([]),
    deleteSavedFiles,
  },
})
// The stores listen to it as soon as they are loaded.
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { words } =
  jest.requireActual<typeof import('@shared/ui/common/words')>('@shared/ui/common/words')
const { Saved } =
  jest.requireActual<typeof import('@/features/saved/saved')>('@/features/saved/saved')

const saved = (id: number, more: Partial<HistoryList[number]> = {}): HistoryList[number] => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: id * 1000, durationSeconds: 60 },
  bytes: id * 1024 ** 2,
  ...more,
})
async function show(all: HistoryList) {
  items = all
  useHistoryStore.setState({ items: all, view: WHOLE_HISTORY })
  await render(<Saved onPaste={() => undefined} />)
}
const titles = () => screen.queryAllByLabelText(/^Watch: /).length
async function choose(option: string) {
  await fireEvent.press(screen.getByRole('button', { name: /^Order and site/ }))
  await fireEvent.press(screen.getByRole('radio', { name: option }))
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }))
}

it('filters and sorts a long history', async () => {
  const many = Array.from({ length: 12 }, (_, index) => saved(12 - index))
  await show([...many, saved(20, { videoId: 'vimeo:20', bytes: 1 })])
  await choose('Vimeo')
  expect(titles()).toBe(1)
  await choose('All sites')
  await choose('Largest first')
  expect(screen.getAllByLabelText(/^Watch: /)[0]).toHaveProp(
    'accessibilityLabel',
    'Watch: Kites 12',
  )
  await choose('Oldest first')
  expect(screen.getAllByLabelText(/^Watch: /)[0]).toHaveProp('accessibilityLabel', 'Watch: Kites 1')
  await act(() => useHistoryStore.getState().changeView({ words: 'kites 1' }))
  const found = screen.getAllByLabelText(/^Watch: /).map((one) => one.props['accessibilityLabel'])
  expect(found).toEqual([1, 10, 11, 12].map((id) => `Watch: Kites ${id}`))
})

it('finds saved videos by the words in the field for links', async () => {
  const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
    '@shared/ui/video/video-store',
  )
  const { SearchPage } =
    jest.requireActual<typeof import('@/pages/search-page')>('@/pages/search-page')
  useHistoryStore.setState({ items: Array.from({ length: 12 }, (_, index) => saved(12 - index)) })
  await render(<SearchPage />)
  const field = screen.getByLabelText('Video link')
  expect(titles()).toBe(0)
  await fireEvent.changeText(field, 'kites 1')
  expect(titles()).toBe(4)
  expect(screen.getByRole('button', { name: 'More: Kites 12' })).toBeOnTheScreen()
  await fireEvent.changeText(field, 'boats 1')
  expect(titles()).toBe(0)
  expect(screen.getByRole('button', { name: 'Search YouTube' })).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Empty the field' }))
  expect(useVideoStore.getState().link).toBe('')
  expect(screen.getByRole('button', { name: 'Links from a text file' })).toBeOnTheScreen()
})

it('deletes a file only after a question that says what happens', async () => {
  words.deletedFile = 'It is deleted from this phone, and you cannot bring it back.'
  await show([saved(1), saved(2)])
  expect(screen.queryByRole('button', { name: /^Order and site/ })).toBeNull()
  const ask = async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'More: Kites 1' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete file: Kites 1' }))
  }
  await ask()
  expect(screen.getByText('Kites 1 (1.0 MB)')).toBeOnTheScreen()
  expect(screen.getByText(/you cannot bring it back/)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Keep the file' }))
  expect(deleteSavedFiles).not.toHaveBeenCalled()

  deleteSavedFiles.mockResolvedValueOnce([
    {
      id: 1,
      problem: 'Android did not allow it, perhaps because the file is open in another program.',
    },
  ])
  await ask()
  await fireEvent.press(screen.getByRole('button', { name: 'Delete the file' }))
  expect(await screen.findByText(/^Android did not allow it/)).toBeOnTheScreen()
  expect(titles()).toBe(2)

  await ask()
  items = [saved(2)]
  await fireEvent.press(screen.getByRole('button', { name: 'Delete the file' }))
  await screen.findByLabelText('Watch: Kites 2')
  expect(deleteSavedFiles).toHaveBeenLastCalledWith({ ids: [1] })
  expect(titles()).toBe(1)
  expect(within(screen.root!).queryByText('Kites 1')).toBeNull()
})

it('names all files of a video that was split', async () => {
  const files = [1, 2, 3].map((n) => ({
    ...{ title: `Part ${n}`, file: `content://${n}#${n}.mp4`, bytes: n < 3 ? 1024 ** 2 : null },
  }))
  await show([saved(1, { files, bytes: 2 * 1024 ** 2 })])
  await fireEvent.press(screen.getByRole('button', { name: 'More: Kites 1' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Delete file: Kites 1' }))
  expect(screen.getByText('Delete these 2 files?')).toBeOnTheScreen()
  expect(screen.getByText('Kites 1 (2 files, 2.0 MB)')).toBeOnTheScreen()
})
