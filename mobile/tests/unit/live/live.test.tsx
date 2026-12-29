import type { Progress, UnfinishedList } from '@shared/api'
import { fireEvent, render, screen } from '@testing-library/react-native'
import engine from '../../../modules/grabmux-engine'
import { WorkNotice } from '../../../src/backend/work-notice'

// The recording itself is tested in desktop/tests/engine/live-streams.test.ts.
const grabmux = {
  onDownloadEvent: () => () => undefined,
  onQueueChange: () => () => undefined,
  finishRecording: jest.fn(() => Promise.resolve(null)),
  cancelDownload: jest.fn(() => Promise.resolve(null)),
  saveRecording: jest.fn(() => Promise.resolve({ ok: true, jobId: 'job', warnings: [] })),
  getPicture: jest.fn(() => Promise.resolve<string | null>(null)),
}
Object.assign(globalThis, { grabmux })
// The stores listen to it as soon as they are loaded.
const { chosenIn } = jest.requireActual<typeof import('@shared/ui/video/choices')>(
  '@shared/ui/video/choices',
)
const { useDownloadStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/download-store')
>('@shared/ui/downloads/download-store')
const { videoOfRecording } =
  jest.requireActual<typeof import('@shared/ui/live/live')>('@shared/ui/live/live')
const { useUnfinishedStore } = jest.requireActual<
  typeof import('@shared/ui/downloads/unfinished-store')
>('@shared/ui/downloads/unfinished-store')
const { useVideoStore } = jest.requireActual<typeof import('@shared/ui/video/video-store')>(
  '@shared/ui/video/video-store',
)
const { LiveChoices } = jest.requireActual<typeof import('@/features/live/live-choices')>(
  '@/features/live/live-choices',
)
const { DownloadingNow } = jest.requireActual<typeof import('@/features/downloads/now')>(
  '@/features/downloads/now',
)
const { UnfinishedDownloads } = jest.requireActual<
  typeof import('@/features/downloads/unfinished-downloads')
>('@/features/downloads/unfinished-downloads')

const left: UnfinishedList[number] = {
  ...{ id: 7, videoId: 'twitch:kiteclub/live', title: 'Red kites', bytes: 5e7 },
  ...{ quality: { kind: 'best' }, isRecording: true },
}
const video = videoOfRecording(left)
const progress: Progress = {
  ...{ step: 'recording', percent: null, bytesPerSecond: null, secondsLeft: null },
  recorded: { seconds: 3725, bytes: 1.5e9, waits: false },
}
beforeEach(() => jest.clearAllMocks())
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const running = (change = {}) => ({
  ...{ status: 'running' as const, jobId: 'job', video, choice: { quality: left.quality } },
  ...{ warnings: [], progress, isStopping: false, ...change },
})

it('lets the user choose when the recording ends by itself', async () => {
  useVideoStore.setState({ limit: null, link: 'https://www.twitch.tv/kiteclub' })
  const Live = () => <LiveChoices choices={useVideoStore()} />
  await render(<Live />)
  await fireEvent.press(
    screen.getByRole('combobox', { name: 'Stop recording: When the stream ends' }),
  )
  await fireEvent.press(screen.getByRole('radio', { name: 'At 5 GB' }))
  const { quality } = chosenIn(useVideoStore.getState(), video)
  expect(quality.limit).toEqual({ megabytes: 5120 })
  // It means nothing for a video that has ended.
  expect(chosenIn(useVideoStore.getState()).quality.limit).toBeUndefined()
  expect(screen.getByRole('button', { name: /finished videos/ })).toBeOnTheScreen()
})

it('shows how much was recorded, and saves it when the user ends it', async () => {
  useDownloadStore.setState({ download: running() })
  await render(<DownloadingNow />)
  expect(screen.getByText('1:02:05')).toBeOnTheScreen()
  expect(screen.getByText('Recording, 1.4 GB so far')).toBeOnTheScreen()
  await press('Stop and save')
  expect(grabmux.finishRecording).toHaveBeenCalledWith({ jobId: 'job' })
  expect(screen.queryByRole('button', { name: 'Stop and save' })).toBeNull()
})

it('asks before a recording is thrown away', async () => {
  useDownloadStore.setState({ download: running() })
  await render(<DownloadingNow />)
  await press('Cancel: Red kites')
  expect(screen.getByText('Delete this recording?')).toBeOnTheScreen()
  await press('Stop and delete')
  expect(grabmux.cancelDownload).toHaveBeenCalledWith({ jobId: 'job', keepPartialFiles: false })
})

it('saves a recording that Android ended', async () => {
  useDownloadStore.setState({ download: { status: 'idle' } })
  useUnfinishedStore.setState({ items: [left], problem: null })
  await render(<UnfinishedDownloads />)
  await press('Save recording: Red kites')
  expect(grabmux.saveRecording).toHaveBeenCalledWith({ id: 7 })
  expect(useDownloadStore.getState().download).toMatchObject({ status: 'running', jobId: 'job' })
})

it('ends the recording from the notification without losing it', () => {
  const update = jest.spyOn(engine, 'updateWork')
  const video = { id: 'localvid_01', title: 'Red kites' }
  const work = { video, canPause: false, isAskedFor: true, cancel: jest.fn(), pause: jest.fn() }
  const pictures = { known: () => null }
  const notice = new WorkNotice(
    () => work,
    () => pictures,
    () => true,
    jest.fn(),
  )
  notice.keepAwake(true)
  notice.show({ type: 'progress', jobId: 'job', progress })
  const text = 'Recording, 1:02:05, 1.4 GB'
  const facts = { title: 'Red kites', text, percent: null, isMoving: true }
  const buttons = { pause: null, cancel: 'Stop and save' }
  expect(update).toHaveBeenCalledWith({ ...facts, ...buttons, sign: '1:02:05' })
})

it('shows the picture that comes after the start, and says when there is none', async () => {
  useDownloadStore.setState({ download: running() })
  const { unmount } = await render(<DownloadingNow />)
  expect(screen.getByText('No picture')).toBeOnTheScreen()
  await unmount()
  grabmux.getPicture.mockResolvedValueOnce('data:image/jpeg;base64,AAAA')
  await render(<DownloadingNow />)
  expect(screen.queryByText('No picture')).toBeNull()
  expect(grabmux.getPicture).toHaveBeenLastCalledWith({ videoId: video.id })
})
