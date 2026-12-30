import { describe, expect, it } from 'vitest'
import { progressSchema } from '../../../../shared/src/api'
import { ProgressTracker } from '@shared/backend/downloads/progress'
import type { VideoFormat } from '@shared/backend/video/details-schema'
import { sample } from '../samples'

const video: VideoFormat = { format_id: '243', ext: 'webm', vcodec: 'vp9', acodec: 'none' }
const audio: VideoFormat = { format_id: '251', ext: 'webm', vcodec: 'none', acodec: 'opus' }
const recorded = sample('progress.txt').trim().split('\n')

function replay(formats: VideoFormat[], lines = recorded) {
  const tracker = new ProgressTracker({ formats, durationSeconds: 3 })
  const states = lines.map((line) => {
    tracker.read(line)
    return tracker.current
  })
  tracker.checking()
  return [...states, tracker.current]
}

describe('ProgressTracker', () => {
  it('shows a retry until data arrives again', () => {
    const lost = '[download] Got error: 20000 bytes read, 1627598 more expected. Retrying (1/3)...'
    const more = '@progress {"id":"243","progress":{"status":"downloading","downloaded_bytes":9}}'
    const [, , waiting, going] = replay([video], [recorded[0]!, more, lost, more])
    expect(waiting).toMatchObject({ step: 'video', retry: { attempt: 1, of: 3 } })
    expect(going).not.toHaveProperty('retry')
  })

  it('counts a stream that an earlier attempt finished', () => {
    const done = '@progress {"id":"243","progress":{"status":"finished","total_bytes":75}}'
    const plan = '[info] x: Downloading 1 format(s): 243+251'
    const states = replay([video, { ...audio, filesize: 25 }], [plan, done])
    expect(states[1]?.percent).toBeCloseTo(0.75 * 96, 5)
  })

  it('covers the whole job and never goes backwards', () => {
    const states = replay([
      { ...video, filesize: 22_471 },
      { ...audio, filesize: 28_984 },
    ])
    const percents = states.map(({ percent }) => percent ?? -1)
    expect(percents).toEqual([...percents].sort((a, b) => a - b))
    expect(percents[0]).toBe(0)
    expect(percents.at(-1)).toBe(98)
    // The video is less than half of the bytes, so finishing it is not half the job.
    const videoDone = states.filter(({ step }) => step === 'video').at(-1)
    expect(videoDone?.percent).toBeCloseTo((22_471 / 51_455) * 96, 1)
    expect(videoDone?.streamPercent).toBe(100)
    expect(states.at(-1)).not.toHaveProperty('streamPercent')
    expect([...new Set(states.map(({ step }) => step))]).toEqual([
      'video',
      'audio',
      'merging',
      'checking',
    ])
    for (const state of states) expect(progressSchema.safeParse(state).success).toBe(true)
  })

  it('gives converting a part of its own', () => {
    const tracker = new ProgressTracker({ formats: [audio], durationSeconds: 3 }, true)
    tracker.read('@progress {"id":"251","progress":{"status":"finished","total_bytes":75}}')
    const arrived = tracker.current.percent!
    tracker.checking()
    expect(tracker.current.percent).toBe(arrived)
    expect([tracker.converting(0), tracker.converting(0.5)]).toEqual([true, false])
    const half = tracker.current
    expect(half).toMatchObject({ step: 'converting', streamPercent: 50 })
    expect(half.percent).toBeGreaterThan(arrived)
    tracker.converting(1)
    expect(tracker.current.percent).toBe(98)
    expect(progressSchema.safeParse(tracker.current).success).toBe(true)
  })

  it('reports speed and time left while downloading only', () => {
    const states = replay([
      { ...video, filesize: 22_471 },
      { ...audio, filesize: 28_984 },
    ])
    const first = states.find(({ bytesPerSecond }) => bytesPerSecond)
    expect(first?.bytesPerSecond).toBeCloseTo(12_251, 0)
    expect(first?.secondsLeft).toBe(5)
    expect(states.at(-1)).toMatchObject({ bytesPerSecond: null, secondsLeft: null })
  })

  it('stays put when an estimate turns out too small', () => {
    const states = replay([
      { ...video, filesize: 22_471 },
      { ...audio, filesize: 10 },
    ])
    const percents = states.map(({ percent }) => percent ?? -1)
    expect(percents).toEqual([...percents].sort((a, b) => a - b))
  })

  it('shows an unknown size as unknown', () => {
    const line = '@progress {"id":"243","progress":{"downloaded_bytes":500,"speed":null}}'
    expect(replay([video, audio], [recorded[0]!, line])[1]).toEqual({
      step: 'video',
      percent: null,
      bytesPerSecond: null,
      secondsLeft: null,
    })
  })

  it('ignores lines it does not understand', () => {
    const states = replay([video], ['@progress {', '@progress {"id":1}', '@step x', 'hello'])
    expect(states[3]).toEqual(states[0])
  })
})
