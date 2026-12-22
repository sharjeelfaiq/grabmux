import { describe, expect, it } from 'vitest'
import { progressSchema } from '../../src/shared/api'
import { ProgressTracker } from '../../src/main/video/progress'
import type { VideoFormat } from '../../src/main/video/read-details'
import { sample } from './samples'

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
    expect([...new Set(states.map(({ step }) => step))]).toEqual([
      'video',
      'audio',
      'merging',
      'checking',
    ])
    for (const state of states) expect(progressSchema.safeParse(state).success).toBe(true)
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
