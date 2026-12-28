import { expect, it } from 'vitest'
import { isOverLimit, sizeProblem, versionFor } from '../../src/facts/video/choose-version'
import { roughSize } from '../../src/facts/lists/list-size'
import type { Version } from '../../src/facts/video/picture'
import { qualityName, withMaxMb } from '../../src/facts/video/quality'

const MB = 1_000_000
const version = (id: string, resolution: number, mb: number | null, least?: number): Version => ({
  ...{ id, resolution, codec: 'h264', fps: 30, isHdr: false, fits: [] },
  estimatedBytes: mb === null ? null : mb * MB,
  ...(least && { leastBytes: least * MB }),
})
const all = [version('137', 1080, 60, 56), version('136', 720, 30, 26), version('135', 480, 14, 10)]
const best = (maxMb: number) => versionFor(all, { kind: 'best', maxMb })

it('takes the best version that fits, picture and sound together', () => {
  expect(best(100)).toMatchObject({ version: { id: '137' }, size: 'fits' })
  expect(best(50)).toEqual({ version: all[1], unmet: [], size: 'fits' })
  expect(best(16).version?.id).toBe('135')
})

it('leaves some room for the rest of the file', () => {
  expect(best(30).version?.id).toBe('135')
})

it('never takes a larger one than the user chose', () => {
  const choice = { kind: 'resolution', resolution: 480, maxMb: 100 } as const
  expect(versionFor(all, choice).version?.id).toBe('135')
  expect(versionFor(all, { ...choice, resolution: 1080, maxMb: 50 }).version?.id).toBe('136')
})

it('takes a smaller sound only if nothing fits otherwise', () => {
  expect(best(12)).toMatchObject({
    ...{ version: { id: '135', estimatedBytes: 10 * MB } },
    ...{ size: 'fits', hasSmallSound: true },
  })
  const languages = { kind: 'best', maxMb: 12, sounds: ['de'] } as const
  expect(versionFor(all, { ...languages, sounds: [...languages.sounds] }).size).toBe('too-large')
  expect(versionFor(all, { kind: 'best', maxMb: 12, container: 'webm' }).size).toBe('too-large')
})

it('counts more languages of the sound', () => {
  expect(versionFor(all, { kind: 'best', maxMb: 50 }, 25 * MB).version?.id).toBe('135')
})

it('offers the smallest version when none fits, and says so', () => {
  const { version: smallest, size } = best(5)
  expect(smallest?.id).toBe('135')
  expect(size).toBe('too-large')
  expect(sizeProblem(5, size, smallest)).toMatch(/^No version of this video fits into 5 MB\./)
})

it('promises nothing when a site gives no sizes', () => {
  const unknown = [version('1', 720, null)]
  const { version: usual, size } = versionFor(unknown, { kind: 'best', maxMb: 16 })
  expect([usual?.id, size]).toEqual(['1', 'unknown'])
  expect(sizeProblem(16, size, usual)).toContain('cannot promise')
  expect(versionFor([], { kind: 'best', maxMb: 16 }).size).toBe('unknown')
})

it('says nothing when it fits, and has no limit unless it was chosen', () => {
  expect(sizeProblem(50, 'fits', all[1])).toBeUndefined()
  expect(versionFor(all, { kind: 'best' })).toEqual({ version: all[0], unmet: [] })
})

it('has a name, and none for sound', () => {
  expect(qualityName(withMaxMb({ kind: 'compatible' }, 25))).toBe('Plays anywhere (up to 25 MB)')
  expect(withMaxMb({ kind: 'audio' }, 25)).toEqual({ kind: 'audio' })
  expect(withMaxMb({ kind: 'best', maxMb: 25 }, null)).toEqual({ kind: 'best' })
})

it('knows when a file came out too large', () => {
  expect([isOverLimit(16 * MB, 16), isOverLimit(16 * MB + 1, 16)]).toEqual([false, true])
})

it('counts at most this size for each video of a list', () => {
  const long = 36_000
  expect(roughSize([long, long, null], { kind: 'best', maxMb: 25 })).toBe(75 * MB)
  expect(roughSize([10], { kind: 'best', maxMb: 25 })).toBe(roughSize([10], { kind: 'best' }))
})
