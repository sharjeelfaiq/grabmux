import type { HistoryList } from '@shared/api'
import { WHOLE_HISTORY } from '@shared/ui/history-view'
import { fireEvent, render, screen, within } from '@testing-library/react-native'

const deleteSavedFiles = jest.fn(() => Promise.resolve<string | null>(null))
let items: HistoryList = []
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    getHistory: () => Promise.resolve(items),
    getFailed: () => Promise.resolve([]),
    getRemembered: () => Promise.resolve([]),
    deleteSavedFiles,
  },
})
// The stores listen to it as soon as they are loaded.
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/history-store')>(
  '@shared/ui/history-store',
)
const { words } = jest.requireActual<typeof import('@shared/ui/words')>('@shared/ui/words')
const { Saved } = jest.requireActual<typeof import('@/components/saved')>('@/components/saved')

const saved = (id: number, more: Partial<HistoryList[number]> = {}): HistoryList[number] => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file: `content://${id}#${id}.mp4`, finishedAt: id * 1000, durationSeconds: 60 },
  bytes: id * 1024 ** 2,
  ...more,
})
async function show(all: HistoryList) {
  items = all
  useHistoryStore.setState({ items: all, view: WHOLE_HISTORY })
  await render(<Saved />)
}
const titles = () => screen.queryAllByLabelText(/^Open file: /).length
async function choose(list: RegExp, option: string) {
  await fireEvent.press(screen.getByRole('combobox', { name: list }))
  await fireEvent.press(screen.getByRole('radio', { name: option }))
}

it('searches, filters and sorts a long history', async () => {
  const many = Array.from({ length: 12 }, (_, index) => saved(12 - index))
  await show([...many, saved(20, { videoId: 'vimeo:20', bytes: 1 })])
  await fireEvent.changeText(screen.getByLabelText('Search saved videos'), 'kites 1')
  expect(titles()).toBe(4)
  await fireEvent.changeText(screen.getByLabelText('Search saved videos'), '')
  await choose(/^Site/, 'Vimeo')
  expect(titles()).toBe(1)
  await choose(/^Site/, 'All sites')
  await choose(/^Order/, 'Largest first')
  expect(screen.getAllByLabelText(/^Open file: /)[0]).toHaveProp(
    'accessibilityLabel',
    'Open file: Kites 12',
  )
})

it('deletes a file only after a question that says what happens', async () => {
  words.deletedFile = 'It is deleted from this phone, and you cannot bring it back.'
  await show([saved(1), saved(2)])
  expect(screen.queryByLabelText('Search saved videos')).toBeNull()
  const ask = async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'More: Kites 1' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Delete file: Kites 1' }))
  }
  await ask()
  expect(screen.getByText('Kites 1 (1.0 MB)')).toBeOnTheScreen()
  expect(screen.getByText(/you cannot bring it back/)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Keep the file' }))
  expect(deleteSavedFiles).not.toHaveBeenCalled()

  deleteSavedFiles.mockResolvedValueOnce('Android did not let Grabmux delete the file.')
  await ask()
  await fireEvent.press(screen.getByRole('button', { name: 'Delete the file' }))
  expect(await screen.findByText(/^Android did not let Grabmux/)).toBeOnTheScreen()
  expect(titles()).toBe(2)

  await ask()
  items = [saved(2)]
  await fireEvent.press(screen.getByRole('button', { name: 'Delete the file' }))
  await screen.findByLabelText('Open file: Kites 2')
  expect(deleteSavedFiles).toHaveBeenLastCalledWith({ id: 1 })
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
