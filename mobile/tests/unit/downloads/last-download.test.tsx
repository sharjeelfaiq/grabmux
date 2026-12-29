import { act, fireEvent, render, screen } from '@testing-library/react-native'

const file = 'content://media/1'
const saved = {
  ...{ id: 1, videoId: 'kites_00001', title: 'Red kites', file, bytes: 5_000_000 },
  ...{ savedAt: '2026-12-29T08:00:00.000Z', durationSeconds: 3, quality: { kind: 'best' } },
}
const openDownload = jest.fn(() => Promise.resolve(null))
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    onHistoryChange: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    openDownload,
  },
})
// The stores listen to it as soon as they are loaded.
const { useDownloadStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/download-store')
>('@shared/ui/downloads/download-store')
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { LastDownload } = jest.requireActual<typeof import('@/features/downloads/last-download')>(
  '@/features/downloads/last-download',
)

const video = { id: 'kites_00001', title: 'Red kites', durationSeconds: 3, thumbnailUrl: null }
const press = (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))

it('offers what a finished download is for, and everything else in the menu', async () => {
  useHistoryStore.setState({ items: [saved] as never })
  useDownloadStore.setState({
    download: {
      ...{ status: 'finished', jobId: 'job', video, choice: { quality: { kind: 'best' } } },
      ...{ file, bytes: 5_000_000 },
    } as never,
  })
  await render(<LastDownload />)
  expect(screen.getByText('Saved and checked')).toBeOnTheScreen()
  for (const name of ['Watch', 'Share']) {
    expect(screen.getByRole('button', { name })).toBeOnTheScreen()
  }
  await press('More: Red kites')
  await press('Open in another app')
  expect(openDownload).toHaveBeenLastCalledWith({ jobId: 'job', action: 'open' })
  await press('Close')
  expect(screen.queryByText('Saved and checked')).toBeNull()
})

it('opens the file itself while the list does not have it', async () => {
  useHistoryStore.setState({ items: [] })
  useDownloadStore.setState({
    download: {
      ...{ status: 'finished', jobId: 'other', video, choice: { quality: { kind: 'best' } } },
      ...{ file, bytes: 5_000_000 },
    } as never,
  })
  await render(<LastDownload />)
  await press('Open file')
  expect(openDownload).toHaveBeenLastCalledWith({ jobId: 'other', action: 'open' })
})
