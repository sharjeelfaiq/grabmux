import { beforeEach, expect, it } from 'vitest'
import type { GrabmuxApi, QueueState } from '@shared/api'

const nothing = () => () => undefined
globalThis.grabmux = {
  onDownloadEvent: nothing,
  onQueueChange: nothing,
} as Partial<GrabmuxApi> as GrabmuxApi
const { useDownloadStore } = await import('@shared/ui/downloads/download-store')
const { partWithNews } = await import('@shared/ui/home')
const { useQueueStore } = await import('@shared/ui/queue/queue-store')

type Item = QueueState['items'][number]
const item = (state: Item['state']) => ({ id: 1, state }) as Item
const queue = (...items: Item[]) =>
  useQueueStore.setState({ queue: { isRunning: true, items } as unknown as QueueState })
const download = (status: string) => useDownloadStore.setState({ download: { status } as never })

beforeEach(() => {
  queue()
  download('idle')
})

it('leads to the downloads while the queue saves its last video', () => {
  queue(item('running'))
  expect(partWithNews()).toBe('downloading')
})

it('leads to the downloads while something is saved, waits or has failed', () => {
  queue(item('waiting'))
  expect(partWithNews()).toBe('downloading')
  queue()
  for (const status of ['running', 'failed']) {
    download(status)
    expect(partWithNews()).toBe('downloading')
  }
})

it('leads to the saved videos once everything is saved', () => {
  expect(partWithNews()).toBe('saved')
  useQueueStore.setState({ queue: null })
  expect(partWithNews()).toBe('saved')
})
