import { beforeEach, expect, it, vi } from 'vitest'
import type { FailedList, GrabmuxApi, StartReply, Video } from '@shared/api'

// On a slow PC, answers come late and in another order. The user goes on meanwhile.

const video = { id: 'one', title: 'One' } as Video
const choice = { quality: { kind: 'best' as const } }
const failed = [{ id: 1, videoId: 'one', title: 'One' }] as FailedList
const queue = { items: [], isRunning: false, stop: null }

/** An answer that the test gives when it wants. */
function later<T>() {
  let answer!: (value: T) => void
  const promise = new Promise<T>((done) => (answer = done))
  return { promise, answer }
}

const api = {
  onDownloadEvent: vi.fn(),
  onQueueChange: vi.fn(),
  startDownload: vi.fn<GrabmuxApi['startDownload']>(),
  addLinksToQueue: vi.fn(() => Promise.resolve({ queue, added: 1, repeated: 0 })),
  startQueue: vi.fn(() => Promise.resolve(queue)),
  getCollections: () => Promise.resolve([]),
  getHistory: vi.fn<GrabmuxApi['getHistory']>(),
  getFailed: vi.fn<GrabmuxApi['getFailed']>(),
  removeFailed: vi.fn<GrabmuxApi['removeFailed']>(() => Promise.resolve([])),
  getSettings: vi.fn(() => Promise.resolve({})),
  forgetRemoved: vi.fn(() => Promise.resolve(null)),
}
const stores = async () => ({
  ...(await import('@shared/ui/downloads/download-store')),
  ...(await import('@shared/ui/queue/queue-store')),
  ...(await import('@shared/ui/saved/history-store')),
  ...(await import('@shared/ui/video/video-store')),
})

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  globalThis.grabmux = api as unknown as GrabmuxApi
})

it.each([
  [{ ok: true, jobId: 'job', warnings: [] } as StartReply, 1],
  [{ ok: false, problem: 'busy', message: 'No.' } as StartReply, 0],
])('waits for the start of a download before the queue goes on', async (reply, starts) => {
  const { useDownloadStore, useQueueStore } = await stores()
  const start = later<StartReply>()
  api.startDownload.mockReturnValue(start.promise)
  const begun = useDownloadStore.getState().start(video, choice)
  const added = useQueueStore.getState().addLinks(['https://youtu.be/works_00001'])
  await vi.waitFor(() => expect(useQueueStore.getState().added).toBe('1 video'))
  expect(api.startQueue).not.toHaveBeenCalled()
  start.answer(reply)
  await Promise.all([begun, added])
  expect(api.startQueue).toHaveBeenCalledTimes(starts)
})

it('keeps what was pasted while a download starts', async () => {
  const { useDownloadStore, useVideoStore } = await stores()
  const start = later<StartReply>()
  api.startDownload.mockReturnValue(start.promise)
  useVideoStore.setState({ state: { status: 'ready', video } })
  const begun = useDownloadStore.getState().start(video, choice)
  useVideoStore
    .getState()
    .pasteSeveral('https://youtu.be/works_00001\nhttps://youtu.be/works_00002')
  start.answer({ ok: true, jobId: 'job', warnings: [] })
  await begun
  expect(useVideoStore.getState().state.status).toBe('several')
})

it('does not show a removed video again when an older list arrives late', async () => {
  const { useHistoryStore } = await stores()
  const slow = later<[]>()
  api.getHistory.mockReturnValueOnce(slow.promise).mockResolvedValue([])
  api.getFailed.mockResolvedValueOnce(failed).mockResolvedValueOnce(failed).mockResolvedValue([])
  const loaded = useHistoryStore.getState().load()
  await useHistoryStore.getState().forgetFailed('one')
  expect(api.removeFailed).toHaveBeenCalledExactlyOnceWith({ ids: [1] })
  slow.answer([])
  await loaded
  expect(useHistoryStore.getState().failed).toEqual([])
})
