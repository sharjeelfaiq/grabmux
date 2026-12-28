import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import {
  findMismatch,
  readList,
  runList,
  type Outcome,
  type Results,
  type TestVideo,
} from '../../../scripts/reliability'

const list = readFileSync(join(import.meta.dirname, '../../../../docs/reliability.md'), 'utf8')
const videos = readList(list)
const noPause = () => Promise.resolve()
const passed: Outcome = { result: 'passed', file: 'av1' }

it('has 50 different videos with a mix of lengths and qualities', () => {
  expect(videos).toHaveLength(50)
  expect(new Set(videos.map(({ id }) => id)).size).toBe(50)
  expect(list.match(/youtube\.com\/shorts\//g)!.length).toBeGreaterThanOrEqual(10)
  const kinds = new Set(videos.map(({ quality }) => quality.kind))
  expect(kinds).toEqual(new Set(['best', 'resolution', 'compatible', 'audio']))
})

it('stops at the bot check and later goes on with what is left', async () => {
  const some = videos.slice(0, 4)
  const results: Results = {}
  const save = vi.fn()
  const answers: Outcome[] = [
    passed,
    { result: 'failed', reason: 'network' },
    { result: 'stopped', reason: 'bot-check' },
    passed,
    passed,
  ]
  const test = vi.fn<(video: TestVideo) => Promise<Outcome>>(() =>
    Promise.resolve(answers.shift()!),
  )
  expect(await runList(some, results, test, save, noPause)).toBe('stopped')
  expect(Object.keys(results)).toHaveLength(2)
  expect(await runList(some, results, test, save, noPause)).toBe('finished')
  expect(test.mock.calls.map(([{ id }]) => id)).toEqual([0, 1, 2, 2, 3].map((i) => some[i]!.id))
  expect(save).toHaveBeenCalledTimes(4)
})

it('compares the file with what was asked for', () => {
  const video = { codec_type: 'video', codec_name: 'h264', width: 1080, height: 1920 }
  const audio = { codec_type: 'audio', codec_name: 'aac' }
  const both = [video, audio]
  expect(findMismatch(both, { kind: 'best' }, [1080, 720])).toBeUndefined()
  expect(findMismatch(both, { kind: 'best' }, [2160, 1080])).toContain('1080p instead of 2160p')
  expect(findMismatch(both, { kind: 'resolution', resolution: 1440 }, [1080])).toBeUndefined()
  expect(findMismatch(both, { kind: 'compatible' }, [1080])).toBeUndefined()
  expect(findMismatch([{ ...video, codec_name: 'vp9' }, audio], { kind: 'compatible' }, [])).toBe(
    'It has vp9 and aac instead of h264 and aac',
  )
  expect(findMismatch([audio], { kind: 'audio' }, [])).toBeUndefined()
  expect(findMismatch(both, { kind: 'audio' }, [])).toContain('only sound')
})
