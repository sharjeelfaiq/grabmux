import type { QueueState } from '@shared/api'
import { fireEvent, render, screen, within } from '@testing-library/react-native'

const retry = jest.fn(() => Promise.resolve())
const openDownload = jest.fn(() => Promise.resolve(null))
Object.assign(globalThis, {
  grabmux: {
    onDownloadEvent: () => () => undefined,
    onQueueChange: () => () => undefined,
    getPicture: () => Promise.resolve(null),
    getHistory: () => Promise.resolve([]),
    openDownload,
  },
})
const { NextList } = jest.requireActual<typeof import('@/features/queue/next-list')>(
  '@/features/queue/next-list',
)
const { useQueueStore } = jest.requireActual<typeof import('@shared/ui/queue/queue-store')>(
  '@shared/ui/queue/queue-store',
)
const { useDownloadStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/download-store')
>('@shared/ui/downloads/download-store')
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useWatchStore } = jest.requireActual<typeof import('@shared/ui/watch/watch-store')>(
  '@shared/ui/watch/watch-store',
)
const { LastDownload } = jest.requireActual<typeof import('@/features/downloads/last-download')>(
  '@/features/downloads/last-download',
)

type Item = QueueState['items'][number]
const item = (id: number, change: Partial<Item> = {}): Item => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ state: 'waiting', groupId: null, failure: null, isStarted: true, log: null, jobId: null },
  ...{ missingSubtitles: [], isHeldBack: false, notes: [] },
  ...change,
})
const queueOf = (...items: Item[]): QueueState => ({
  ...{ items, isRunning: true, hold: null, blocked: [], stop: null },
  groups: [{ id: 9, name: 'Birds', saved: 2 }],
})

it('shows what failed in a group above the others, with what can be done', async () => {
  useQueueStore.setState({ retry })
  await render(
    <NextList
      queue={queueOf(
        item(1),
        item(2, { isStarted: false }),
        item(3, { state: 'failed', failure: 'network' }),
      )}
    />,
  )
  expect(screen.getAllByRole('header').map((one) => one.props['children'] as string)).toEqual([
    'Not saved',
    'Next',
  ])
  const failed = within(screen.getByLabelText('Videos that were not saved'))
  expect(failed.getByText('Kites 3')).toBeOnTheScreen()
  expect(failed.getByText(/^Failed: ./)).toBeOnTheScreen()
  await fireEvent.press(failed.getByRole('button', { name: 'Try again: Kites 3' }))
  expect(retry).toHaveBeenCalledWith(3)
  // Only what waits can be moved, so only that is in the list for it.
  const others = within(screen.getByLabelText('Videos in the queue'))
  expect(others.queryByText('Kites 3')).toBeNull()
  expect(others.getByText(/^Next, /)).toBeOnTheScreen()
  expect(others.getByText(/^Paused, /)).toBeOnTheScreen()
})

it('has no heading for a queue in which only something has failed', async () => {
  await render(<NextList queue={queueOf(item(3, { state: 'failed', failure: 'private' }))} />)
  expect(screen.getByText('Not saved')).toBeOnTheScreen()
  expect(screen.queryByText('Next')).toBeNull()
  expect(screen.queryByRole('button', { name: /^Try again/ })).toBeNull()
})

it('keeps the videos of a list together, also those that have failed', async () => {
  const own = { groupId: 9, isStarted: false }
  await render(
    <NextList
      queue={{
        ...queueOf(item(1, { ...own, state: 'failed', failure: 'private' }), item(2, own)),
        isRunning: false,
      }}
    />,
  )
  expect(screen.queryByText('Not saved')).toBeNull()
  expect(screen.getByText('Paused, 2 saved, 1 waiting, 1 not saved')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Show 2 videos' }))
  const videos = within(screen.getByLabelText('Videos of Birds'))
  expect(videos.getByText(/^Failed: ./)).toBeOnTheScreen()
  expect(videos.getByText(/^Paused, .*, next$/)).toBeOnTheScreen()
})

describe('the last download', () => {
  const file = 'content://1#Kites.mp4'
  const video = { id: 'kites_1', title: 'Kites 1', durationSeconds: 3, thumbnailUrl: null }
  const saved = {
    ...{ id: 1, videoId: video.id, title: video.title, quality: { kind: 'best' }, file },
    ...{ finishedAt: 1, durationSeconds: 3, bytes: 5 },
  }
  beforeEach(() =>
    useDownloadStore.setState({
      download: {
        ...{ status: 'finished', jobId: 'job', video, choice: { quality: { kind: 'best' } } },
        ...{ file, bytes: 5 },
      } as never,
    }),
  )

  it('can be watched in Grabmux at once', async () => {
    useHistoryStore.setState({ items: [saved] as never })
    const open = jest.fn()
    useWatchStore.setState({ open })
    await render(<LastDownload />)
    await fireEvent.press(screen.getByRole('button', { name: 'Watch' }))
    expect(open).toHaveBeenCalledWith(saved)
    expect(openDownload).not.toHaveBeenCalled()
  })

  it('opens as a file when the list could not take it', async () => {
    useHistoryStore.setState({ items: [] })
    await render(<LastDownload />)
    await fireEvent.press(screen.getByRole('button', { name: 'Open file' }))
    expect(openDownload).toHaveBeenCalledWith({ jobId: 'job', action: 'open' })
  })
})
