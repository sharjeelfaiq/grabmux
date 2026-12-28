import { expect, it } from 'vitest'
import { hintsOn, hintText, type Hint } from '@shared/facts/guide/hints'

const HINTS: Hint[] = [
  { id: 'follow', channel: 'NASA', link: 'https://www.youtube.com/@NASA', videos: 3 },
  { id: 'several' },
  { id: 'preset', wish: { quality: { kind: 'best' } } },
  { id: 'collections', videos: 30 },
  { id: 'watch' },
  { id: 'share' },
]

it('has at most five hints on Windows and six on the phone', () => {
  expect(hintsOn('windows')).toHaveLength(5)
  expect(hintsOn('windows')).not.toContain('share')
  expect(hintsOn('phone')).toHaveLength(6)
  expect(HINTS.map(({ id }) => id).sort()).toEqual([...hintsOn('phone')].sort())
})

it('says each of them in at most 15 words, with a button that names what it does', () => {
  for (const app of ['windows', 'phone'] as const) {
    for (const hint of HINTS) {
      const { text, button } = hintText(hint, app)
      expect(text.split(' ').length, text).toBeLessThanOrEqual(15)
      expect(text).not.toMatch(/[!?\u2014]/)
      expect(button).toMatch(/^[A-Z][a-z]+( [a-z]+){0,2}$/)
    }
  }
})

it('counts the videos of the channel in words', () => {
  const text = (videos: number) => hintText({ ...HINTS[0], videos } as Hint, 'phone').text
  expect(text(3)).toBe('You saved three videos from NASA. Follow it, and Grabmux finds new ones.')
  expect(text(9)).toContain('saved nine videos')
  expect(text(12)).toContain('saved 12 videos')
})
