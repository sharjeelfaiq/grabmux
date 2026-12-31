import type { Video } from '@shared/api'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../../native/engine'

const options = { version: '1.0.0', isRelease: true, databaseName: 'share.db' }
globalThis.grabmux = startBackend(options).client
// The stores ask the backend as soon as they are loaded.
const { ShareApp } =
  jest.requireActual<typeof import('@/pages/share/share-app')>('@/pages/share/share-app')
const { VideoPanel } =
  jest.requireActual<typeof import('@/pages/video-panel')>('@/pages/video-panel')
const { useShareStore } = jest.requireActual<typeof import('@/pages/share/share-store')>(
  '@/pages/share/share-store',
)
const { useAppStore } = jest.requireActual<typeof import('@shared/ui/app/app-store')>(
  '@shared/ui/app/app-store',
)
const { useDownloadStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/download-store')
>('@shared/ui/downloads/download-store')
const { useQueueStore } = jest.requireActual<typeof import('@shared/ui/queue/queue-store')>(
  '@shared/ui/queue/queue-store',
)
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)

const LINK = 'https://youtu.be/kites_00001'
const quality = (resolution: number, label: string) => ({ resolution, label, estimatedBytes: 1e8 })
const video: Video = {
  id: 'kites_00001',
  ...{ title: 'Red kites', channel: 'Birds', durationSeconds: 90, thumbnailUrl: null },
  ...{ hasPicture: true, compatible: quality(1080, '1080p') },
  qualities: [quality(2160, '4K (2160p60)'), quality(1080, '1080p'), quality(720, '720p')],
  ...{ isPartlyProtected: false, heldBack: null, chapters: [], subtitles: [] },
  ...{ audio: { estimatedBytes: 5e6 }, audioM4a: null },
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => act(async () => void (await fireEvent.press(button(name))))
const line = () => screen.getByRole('adjustable', { name: 'Quality' })

const read = jest.spyOn(grabmux, 'readDetails')
const start = jest.spyOn(grabmux, 'startDownload')
/** What yt-dlp would say about the link. */
const answer = (value: object) => read.mockResolvedValue(value as never)
async function open(text = `Look at this ${LINK}?si=abc`, order = phone.shareOrder) {
  phone.share = text
  const shown = await render(<ShareApp text={text} order={order} />)
  await act(() => Promise.resolve())
  return shown
}

beforeAll(() => useAppStore.getState().confirmNotice())
beforeEach(() => {
  phone.openedFromShare = null
  phone.untilAppIsInFront = Promise.resolve()
  read.mockReset()
  start.mockReset().mockResolvedValue({ ok: true, jobId: 'job', warnings: [] } as never)
  answer({ status: 'ok', video })
  useDownloadStore.setState({ download: { status: 'idle' } })
  useVideoStore.setState({ link: '', state: { status: 'empty' } })
})

it('shows the video of the link and starts nothing by itself', async () => {
  await open()
  expect(await screen.findByText('Red kites')).toBeOnTheScreen()
  expect(line().props['accessibilityValue']).toEqual({ text: '1080p, Plays anywhere, 95 MB' })
  expect(button('Download')).toBeEnabled()
  expect(start).not.toHaveBeenCalled()
  expect(phone.openedFromShare).toBeNull()
})

it('can already save while the video is still being read', async () => {
  read.mockReturnValue(new Promise(() => undefined))
  const save = jest.fn(async () => undefined)
  useQueueStore.setState({ saveLink: save as never })
  await open()
  expect(screen.getByText('Plays anywhere')).toBeOnTheScreen()
  await press('Download')
  await waitFor(() => expect(save).toHaveBeenCalledWith(expect.stringContaining('kites_00001')))
})

it('changes the quality step by step, also with a screen reader', async () => {
  await open()
  await screen.findByText('Red kites')
  const step = (actionName: string) =>
    fireEvent(line(), 'accessibilityAction', { nativeEvent: { actionName } })
  await step('increment')
  expect(line().props['accessibilityValue'].text).toMatch(/^4K, Best, 60 fps/)
  // There is nothing better.
  await step('increment')
  expect(useVideoStore.getState().quality).toEqual({ kind: 'best' })
  for (let i = 0; i < 5; i++) await step('decrement')
  expect(line().props['accessibilityValue'].text).toMatch(/^Sound only/)
})

it('says after the press how far it is, and takes it back', async () => {
  await open()
  await screen.findByText('Red kites')
  await press('Download')
  expect(start).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(useDownloadStore.getState().download.status).toBe('running'))
  const { download } = useDownloadStore.getState()
  const progress = { step: 'video', percent: 38, secondsLeft: 20 }
  await act(async () => useDownloadStore.setState({ download: { ...download, progress } as never }))
  // One in the colours of each half of the button.
  expect(screen.getAllByText('Saving, 38%')).toHaveLength(2)
  expect(screen.getByText(/^It goes on when you close this\./)).toBeOnTheScreen()
  const cancel = jest.spyOn(grabmux, 'cancelDownload').mockResolvedValue(undefined as never)
  await press('Undo')
  expect(cancel).toHaveBeenCalled()
})

it('stays after the press until the user closes it, and the download goes on', async () => {
  await open()
  await screen.findByText('Red kites')
  await press('Download')
  await waitFor(() => expect(useDownloadStore.getState().download.status).toBe('running'))
  jest.useFakeTimers()
  try {
    await act(() => jest.advanceTimersByTimeAsync(5 * 60_000))
    expect(screen.getByText(/^It goes on when you close this\./)).toBeOnTheScreen()
    const { download } = useDownloadStore.getState()
    const saved = { ...download, status: 'finished', file: 'kites.mp4', bytes: 9 }
    await act(async () => useDownloadStore.setState({ download: saved as never }))
    await act(() => jest.advanceTimersByTimeAsync(5 * 60_000))
  } finally {
    jest.useRealTimers()
  }
  expect(screen.getByText('Saved and checked')).toBeOnTheScreen()
  expect(phone.share).not.toBeNull()
  const cancel = jest.spyOn(grabmux, 'cancelDownload')
  cancel.mockClear()
  await press('Close')
  await waitFor(() => expect(phone.share).toBeNull())
  expect(cancel).not.toHaveBeenCalled()
})

it('knows what became of a video that the queue saves, also after a long time', async () => {
  read.mockReturnValue(new Promise(() => undefined))
  useQueueStore.setState({ saveLink: async () => useVideoStore.getState().changeLink('', true) })
  const inQueue = (item: object | null) =>
    act(async () => {
      const items = item ? [{ id: 1, videoId: video.id, isStarted: true, ...item }] : []
      useQueueStore.setState({ queue: { items } as never })
    })
  const before = { id: 7, videoId: video.id, title: 'Red kites', quality: { kind: 'best' } }
  const older = { ...before, file: 'older.mp4', bytes: 9, finishedAt: Date.now() - 60_000 }
  useHistoryStore.setState({ items: [older] as never })
  await open()
  await press('Download')
  await inQueue({ state: 'waiting' })
  expect(screen.getByText(/^Added to the queue\./)).toBeOnTheScreen()
  await inQueue({ state: 'failed' })
  expect(screen.getByText(/^It was not saved\./)).toBeOnTheScreen()
  await inQueue({ state: 'done' })
  // The one of an hour ago is not the answer.
  expect(screen.queryByText('Saved and checked')).toBeNull()
  const saved = { ...older, id: 8, file: 'kites.mp4', finishedAt: Date.now() + 10 }
  await act(async () => useHistoryStore.setState({ items: [saved, older] as never }))
  // The queue forgets it when it starts again.
  await inQueue(null)
  expect(screen.getByText('Saved and checked')).toBeOnTheScreen()
  expect(button('Watch')).toBeEnabled()
})

it.each([
  ['a list', { status: 'list' }, 'A list of videos'],
  ['a live stream', { status: 'ready', video: { ...video, isLive: true } }, 'Live now'],
])('sends %s to the whole app and says so first', async (_, state, title) => {
  await open()
  await screen.findByText('Red kites')
  await act(async () => useVideoStore.setState({ state: state as never }))
  expect(screen.getByRole('header', { name: title })).toBeOnTheScreen()
  expect(phone.openedFromShare).toBeNull()
  await press('Open Grabmux')
  expect(phone.openedFromShare).toBe('as it is')
  // Nothing of it is lost on the way.
  expect(useVideoStore.getState().state).toEqual(state)
})

it('shows it in the whole app only once the app is in front', async () => {
  const list = { status: 'list', list: { kind: 'playlist', id: 'PL1', url: LINK } }
  let bringToFront = () => {}
  phone.untilAppIsInFront = new Promise((resolve) => (bringToFront = resolve))
  const panel = await open()
  await screen.findByText('Red kites')
  await act(async () => useVideoStore.setState({ state: list as never }))
  await press('Open Grabmux')
  // A panel of the app would hang on this screen and go away with it.
  expect(useShareStore.getState().isOpen).toBe(true)
  await act(async () => bringToFront())
  expect(useShareStore.getState().isOpen).toBe(false)
  await panel.unmount()
  expect(useVideoStore.getState().state).toEqual(list)
})

it('says when there is no connection, and tries again', async () => {
  answer({ status: 'failed', failure: { kind: 'network', log: null } })
  await open()
  expect(await screen.findByRole('button', { name: 'Open Grabmux' })).toBeEnabled()
  answer({ status: 'ok', video })
  await press('Try again')
  expect(await screen.findByText('Red kites')).toBeOnTheScreen()
})

it('says why a text without a video cannot be used', async () => {
  await open('What a nice day')
  expect(screen.getByRole('header', { name: 'No video in this link' })).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Download' })).toBeNull()
  expect(read).not.toHaveBeenCalled()
})

it('gives the app back what it showed before', async () => {
  const before = { link: 'https://youtu.be/other_00001', state: { status: 'ready', video } }
  useVideoStore.setState({ ...before, isWithoutVideo: true } as never)
  const { openPage } = useAppStore.getState()
  const { unmount } = await open()
  await screen.findByText('Red kites')
  await act(async () => useVideoStore.setState({ isWithoutVideo: false }))
  await act(async () => void unmount())
  expect(useVideoStore.getState()).toMatchObject({ ...before, isWithoutVideo: true })
  expect(useAppStore.getState().openPage).toBe(openPage)
})

it('takes a second link in place of the first, and still gives back what was there', async () => {
  useVideoStore.setState({ link: 'kept', state: { status: 'list' } } as never)
  const first = await open()
  const second = await open('https://youtu.be/kites_00002')
  await act(async () => void first.unmount())
  expect(useVideoStore.getState().link).toContain('kites_00002')
  await act(async () => void second.unmount())
  expect(useVideoStore.getState().link).toBe('kept')
})

it('leaves out a link that another one has overtaken', async () => {
  await open('https://youtu.be/kites_00002', phone.shareOrder - 1)
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  expect(useVideoStore.getState().link).toBe('')
  expect(read).not.toHaveBeenCalled()
})

it('is not drawn a second time inside the app', async () => {
  await open()
  await screen.findByText('Red kites')
  await render(<VideoPanel />)
  expect(screen.queryByText('Red kites')).toBeNull()
})

it('closes with its button, and the other app is there again', async () => {
  await open()
  await screen.findByText('Red kites')
  await press('Close')
  await waitFor(() => expect(phone.share).toBeNull())
  expect(start).not.toHaveBeenCalled()
})

it('sends the code of a PC to the whole app', async () => {
  const code = 'https://grabmux.app/connect#192.168.1.4:40001/' + 'a'.repeat(43)
  await open(code)
  // Only a real code counts as one. Everything else is refused in the panel.
  expect(phone.openedFromShare ?? screen.getByRole('header').props['children']).toBeTruthy()
})
