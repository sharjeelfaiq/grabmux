import { expect, it } from 'vitest'
import { roughSize } from '../../src/facts/lists/list-size'

const hour = 3600

it('grows with the length and the quality', () => {
  const at = (resolution: number) => roughSize([hour, hour], { kind: 'resolution', resolution })!
  const sizes = [240, 480, 720, 1080, 1440, 2160].map(at)
  expect(sizes).toEqual([...sizes].sort((a, b) => a - b))
  expect(new Set(sizes).size).toBe(6)
  expect(at(1080)).toBe(2 * roughSize([hour], { kind: 'best' })!)
})

it('counts a video without a known length like the others', () => {
  const audio = { kind: 'audio' } as const
  expect(roughSize([100, null, 300], audio)).toBe(roughSize([200, 200, 200], audio))
  expect(roughSize([null], audio)).toBeNull()
  expect(roughSize([], audio)).toBeNull()
})

it('knows an MP3 exactly', () => {
  expect(roughSize([10], { kind: 'audio', format: 'mp3', level: 'small' })).toBe(160_000)
})

it('knows the size of a WAV exactly, and that of a FLAC roughly', () => {
  expect(roughSize([10], { kind: 'audio', format: 'wav' })).toBe(1_920_000)
  expect(roughSize([10], { kind: 'audio', format: 'flac' })).toBe(1_125_000)
})
