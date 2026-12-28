import { expect, it } from 'vitest'
import { showOnTaskbar } from '../../../src/main/window/taskbar'
import type { DownloadEvent, Progress } from '../../../../shared/src/api'

const jobId = 'job'
const progress = (percent: number | null): DownloadEvent => {
  const report: Progress = { step: 'video', percent, bytesPerSecond: null, secondsLeft: null }
  return { type: 'progress', jobId, progress: report }
}
const failure = { kind: 'network', log: null } as const

it.each<[string, DownloadEvent, unknown[]]>([
  ['a known size', progress(42), [0.42, { mode: 'normal' }]],
  ['the start', progress(0), [0, { mode: 'normal' }]],
  ['an unknown size', progress(null), [2, { mode: 'indeterminate' }]],
  ['a saved file', { type: 'finished', jobId, file: 'x', bytes: 1 }, [-1]],
  ['a cancelled download', { type: 'cancelled', jobId }, [-1]],
  ['a failure', { type: 'failed', jobId, failure, canResume: true, canMergeAgain: false }, [-1]],
])('shows %s', (_name, event, expected) => {
  const calls: unknown[][] = []
  showOnTaskbar({ setProgressBar: (...values) => calls.push(values) }, event)
  expect(calls).toEqual([expected])
})
