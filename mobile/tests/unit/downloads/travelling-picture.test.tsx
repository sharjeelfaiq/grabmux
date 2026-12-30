import type { HistoryList, QueueState, Video } from '@shared/api'
import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import type { Box } from '@/features/saved/picture-places'

// The picture of a video goes from its panel to Downloading, and on to what it became. How it looks is tried in
// scripts/emulator/travel-tests.mjs, because nothing has a size here.
const mockBox: Box = { x: 0, y: 100, width: 160, height: 90 }
jest.mock('@/features/saved/picture-places', () => ({
  ...jest.requireActual<object>('@/features/saved/picture-places'),
  boxOf: (view: unknown) => (view ? mockBox : null),
}))

const options = { version: '1.0.0', isRelease: false, databaseName: 'travel.db' }
globalThis.grabmux = startBackend(options).client
const { App } = jest.requireActual<typeof import('@/app')>('@/app')
const { useDownloadStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/download-store')
>('@shared/ui/downloads/download-store')
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useQueueStore } = jest.requireActual<typeof import('@shared/ui/queue/queue-store')>(
  '@shared/ui/queue/queue-store',
)
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { showPart } = jest.requireActual<typeof import('@/features/app/place-store')>(
  '@/features/app/place-store',
)

const video: Video = {
  ...{
    id: 'kites_00001',
    title: 'Kites 1',
    channel: null,
    durationSeconds: 60,
    thumbnailUrl: null,
  },
  ...{
    hasPicture: true,
    qualities: [],
    compatible: null,
    isPartlyProtected: false,
    heldBack: null,
  },
  ...{ audio: null, audioM4a: null, subtitles: [], chapters: [] },
}
const choice = { quality: { kind: 'best' as const } }
const running = {
  ...{ status: 'running' as const, jobId: 'job', video, choice, warnings: [] },
  ...{ progress: null, isStopping: false },
}
const item = (id: number, state: 'waiting' | 'running' | 'failed') =>
  ({
    ...{ id, videoId: `kites_0000${id}`, title: `Kites ${id}`, ...choice, state, groupId: null },
    ...{ subtitles: [], missingSubtitles: [], notes: [], isStarted: true, jobId: `job ${id}` },
    ...(state === 'failed' && { failure: 'refused' }),
  }) as unknown as QueueState['items'][number]
const queueOf = (...items: QueueState['items']): QueueState =>
  ({ ...useQueueStore.getState().queue!, items, groups: [], isRunning: true }) as QueueState
const all = { includeHiddenElements: true }
const travelling = () => screen.queryAllByTestId('travelling', all).length

async function start(hasMotion = true) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(!hasMotion)
  jest.spyOn(grabmux, 'getPicture').mockResolvedValue('data:image/jpeg;base64,AA==')
  await useAppStore.getState().confirmNotice()
  await act(() => showPart('saved'))
  await render(<App />)
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 20))))
  jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick'] })
}
const goOn = () => act(async () => void (await jest.advanceTimersByTimeAsync(1000)))
/** What a press on Download and the answer to it do. */
const open = () =>
  act(() => useVideoStore.setState({ link: 'kites', state: { status: 'ready', video } }))
const close = () => useVideoStore.setState({ link: '', state: { status: 'empty' } })
afterEach(async () => {
  await goOn()
  jest.useRealTimers()
  await act(() => {
    close()
    useDownloadStore.setState({ download: { status: 'idle' } })
    useQueueStore.setState({ queue: queueOf(), added: null })
  })
  jest.restoreAllMocks()
})

it('goes from the panel to Downloading, and becomes the small picture of what was saved', async () => {
  await start()
  await open()
  expect(travelling()).toBe(0)
  await act(() => {
    useDownloadStore.setState({ download: running })
    close()
  })
  expect(travelling()).toBe(1)
  // It is there already, and can be stopped meanwhile.
  expect(screen.getByRole('button', { name: 'Cancel: Kites 1' })).toBeOnTheScreen()
  await goOn()
  expect(travelling()).toBe(0)

  const file = 'content://1#1.mp4'
  await act(() =>
    useDownloadStore.setState({
      download: { ...running, status: 'finished', file, bytes: 5, files: [], notes: [] } as never,
    }),
  )
  expect(travelling()).toBe(1)
  await goOn()
  expect(travelling()).toBe(0)
})

it('goes to its row when it is added, and from there to the free place', async () => {
  await start()
  await act(() => showPart('downloading'))
  await act(() => useQueueStore.setState({ queue: queueOf(item(2, 'running')) }))
  await open()
  // The list has it before the panel closes.
  const queue = queueOf(item(2, 'running'), item(1, 'waiting'))
  await act(() => useQueueStore.setState({ queue }))
  expect(travelling()).toBe(0)
  await act(() => {
    useQueueStore.setState({ added: 'Kites 1' })
    close()
  })
  expect(travelling()).toBe(1)
  await goOn()
  // The other one is saved, and this one is next.
  await act(() => useQueueStore.setState({ queue: queueOf(item(1, 'running')) }))
  expect(travelling()).toBe(1)
  await goOn()
  expect(travelling()).toBe(0)
})

it('stands still when a panel is closed, when a download fails, and behind another panel', async () => {
  await start()
  await act(() => showPart('downloading'))
  await act(() => useQueueStore.setState({ queue: queueOf(item(1, 'waiting')) }))
  await open()
  await act(close)
  expect(travelling()).toBe(0)

  await act(() => useQueueStore.setState({ queue: queueOf() }))
  await act(() => useDownloadStore.setState({ download: running }))
  const failed = { ...running, status: 'failed', failure: { kind: 'network' }, canResume: false }
  await act(() =>
    useDownloadStore.setState({ download: { ...failed, canMergeAgain: false } as never }),
  )
  expect(travelling()).toBe(0)
  await act(() => useDownloadStore.setState({ download: { status: 'idle' } }))

  await act(() => useQueueStore.setState({ queue: queueOf(item(2, 'waiting')) }))
  await open()
  await act(() => useQueueStore.setState({ queue: queueOf(item(2, 'running')) }))
  expect(travelling()).toBe(0)
})

it('moves nothing when Android shows no animations', async () => {
  await start(false)
  await open()
  await act(() => {
    useDownloadStore.setState({ download: running })
    close()
  })
  expect(screen.getByRole('button', { name: 'Cancel: Kites 1' })).toBeOnTheScreen()
  expect(travelling()).toBe(0)
})

it('lets the tab take a touch and never its sign, which goes when the download ends', async () => {
  await start()
  await act(() => useDownloadStore.setState({ download: running }))
  await act(() => showPart('saved'))
  await goOn()
  const tab = screen.getByRole('tab', { name: /^Downloading, / })
  const signs = within(tab).getAllByText(/^(\d+%|…)$/)
  expect(signs).toHaveLength(1)
  let above = signs[0]!.parent
  while (above && above !== tab && above.props['pointerEvents'] !== 'none') above = above.parent
  expect(above).not.toBe(tab)
  expect(above?.props['pointerEvents']).toBe('none')
})

it('says how many videos are new until Saved is opened', async () => {
  await start()
  await act(() => showPart('downloading'))
  const saved = (id: number): HistoryList[number] => ({
    ...{ id, videoId: `kites_0000${id}`, title: `Kites ${id}`, ...choice },
    ...{ file: `content://${id}#${id}.mp4`, finishedAt: Date.now() + id },
    ...{ durationSeconds: 60, bytes: 5 },
  })
  expect(screen.queryByTestId('new-saved')).toBeNull()
  await act(() => useHistoryStore.setState({ items: [saved(2), saved(1)] }))
  expect(screen.getByTestId('new-saved')).toBeOnTheScreen()
  const tab = screen.getByRole('tab', { name: 'Saved, 2 new' })
  jest.setSystemTime(Date.now() + 1000)
  await act(async () => void (await fireEvent.press(tab)))
  await goOn()
  expect(screen.queryByTestId('new-saved')).toBeNull()
  await act(() => showPart('downloading'))
  expect(screen.getByRole('tab', { name: 'Saved' })).toBeOnTheScreen()
})
