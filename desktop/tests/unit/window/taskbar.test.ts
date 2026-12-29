import { beforeEach, expect, it } from 'vitest'
import { TaskbarLine } from '../../../src/main/window/taskbar'
import type { DownloadEvent, Progress, QueueState } from '../../../../shared/src/api'

const jobId = 'job'
const progress = (percent: number | null): DownloadEvent => {
  const report: Progress = { step: 'video', percent, bytesPerSecond: null, secondsLeft: null }
  return { type: 'progress', jobId, progress: report }
}
const failure = { kind: 'network', log: null } as const
const failed: DownloadEvent = {
  ...{ type: 'failed', jobId, failure, canResume: true, canMergeAgain: false },
}
const finished: DownloadEvent = { type: 'finished', jobId, file: 'x', bytes: 1 }
const queue = (isRunning: boolean, state: string, hold: object | null = null) =>
  ({ isRunning, hold, items: [{ id: 1, state }] }) as unknown as QueueState

const NONE = [-1]
const RED = [1, { mode: 'error' }]
const YELLOW = [1, { mode: 'paused' }]

let shown: unknown[]
let isFocused: boolean
let line: TaskbarLine
/** What the window tells: that it is in front, or gone. */
let tell: Record<string, () => void>
const open = () => {
  tell = {}
  const hear = (event: string, act: () => void) => void (tell[event] = act)
  line.follow({
    setProgressBar: (...values: unknown[]) => void (shown = values),
    isFocused: () => isFocused,
    ...{ on: hear, once: hear },
  } as never)
}
beforeEach(() => {
  shown = []
  isFocused = false
  line = new TaskbarLine()
  open()
})

it.each<[string, DownloadEvent, unknown[]]>([
  ['a known size', progress(42), [0.42, { mode: 'normal' }]],
  ['the start', progress(0), [0, { mode: 'normal' }]],
  ['an unknown size', progress(null), [2, { mode: 'indeterminate' }]],
  ['a saved file', finished, NONE],
  ['a cancelled download', { type: 'cancelled', jobId }, NONE],
  ['a failure', failed, RED],
])('shows %s', (_name, event, expected) => {
  line.hear(event)
  expect(shown).toEqual(expected)
})

it('stays red after a failure until Grabmux is in front, also while the next one runs', () => {
  line.hear(failed)
  line.hear(progress(42))
  expect(shown).toEqual([0.42, { mode: 'error' }])
  line.hear(finished)
  expect(shown).toEqual(RED)
  tell['focus']!()
  expect(shown).toEqual(NONE)
})

it('is not red for somebody who has Grabmux in front', () => {
  isFocused = true
  line.hear(failed)
  expect(shown).toEqual(NONE)
})

it('is yellow while a queue that ran is paused', () => {
  line.hearQueue(queue(true, 'waiting'))
  expect(shown).toEqual(NONE)
  line.hearQueue(queue(false, 'waiting'))
  line.hearQueue(queue(false, 'waiting'))
  expect(shown).toEqual(YELLOW)
  // A single download beside it has its own line.
  line.hear(progress(10))
  expect(shown).toEqual([0.1, { mode: 'normal' }])
  line.hear(finished)
  expect(shown).toEqual(YELLOW)
  line.hearQueue(queue(true, 'waiting'))
  expect(shown).toEqual(NONE)
  line.hearQueue(queue(false, 'done'))
  expect(shown).toEqual(NONE)
})

it('is not yellow for videos that were only put aside', () => {
  line.hearQueue(queue(false, 'waiting'))
  expect(shown).toEqual(NONE)
})

it('is yellow while the queue waits for a connection', () => {
  line.hearQueue(queue(false, 'waiting', { message: 'x' }))
  expect(shown).toEqual(YELLOW)
})

it('says the same in a new window', () => {
  line.hear(failed)
  tell['closed']!()
  shown = []
  line.hear(progress(5))
  expect(shown).toEqual([])
  open()
  expect(shown).toEqual([0.05, { mode: 'error' }])
})
