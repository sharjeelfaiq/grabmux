import { expect, it } from 'vitest'
import type { QueueState } from '@shared/api'
import { blockedTexts, stopNote } from '@shared/ui/sign-in/blocked'

const failure = (site: 'tiktok' | 'instagram') => ({ kind: 'rate-limit', site, log: null }) as const
const item = (id: number, videoId: string, state: 'waiting' | 'done') => ({ id, videoId, state })
const queue = (change: object) =>
  ({
    isRunning: true,
    stop: null,
    hold: null,
    blocked: [
      { site: 'tiktok', failure: failure('tiktok'), message: 'Wait.' },
      { site: 'instagram', failure: failure('instagram'), message: 'Wait.' },
    ],
    items: [
      item(1, 'tiktok:1', 'waiting'),
      item(2, 'tiktok:2', 'waiting'),
      item(3, 'instagram:3', 'waiting'),
      item(4, 'a', 'done'),
    ],
    ...change,
  }) as unknown as QueueState

it('names each site that refused, while the others go on', () => {
  expect(blockedTexts(queue({})).map(({ message }) => message)).toEqual([
    'Wait. Its 2 videos wait until the queue has ended. Then you can start it again.',
    'Wait. Its video waits until the queue has ended. Then you can start it again.',
  ])
  expect(blockedTexts(queue({}))[0]!.title).toContain('TikTok')
})

it('does not repeat the reason for the stop, or a site without videos', () => {
  const stop = { failure: failure('tiktok'), message: 'Wait.' }
  const ended = queue({ isRunning: false, stop })
  expect(blockedTexts(ended).map(({ site }) => site)).toEqual(['instagram'])
  expect(blockedTexts(queue({ items: [] }))).toEqual([])
  expect(stopNote(stop.failure)).toContain('the next videos from TikTok')
  expect(stopNote({ kind: 'network', log: null })).not.toContain('from')
})
