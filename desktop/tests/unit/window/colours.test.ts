import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { WINDOW_COLOURS } from '../../../src/main/window/window-colours'

const styles = readFileSync(
  join(import.meta.dirname, '../../../src/renderer/src/styles.css'),
  'utf8',
)

function colour(name: string, theme: 'light' | 'dark'): string {
  const value = new RegExp(`--color-${name}: ([^;]+);`).exec(styles)?.[1] ?? ''
  const found = value.match(/#[0-9a-f]{6}/g) ?? []
  const used = theme === 'dark' ? (found[1] ?? found[0]) : found[0]
  if (!used) throw new Error(`No colour ${name}`)
  return used
}

/** The contrast of WCAG 2. */
function contrast(one: string, other: string): number {
  const [high, low] = [one, other].map(luminance).sort((a, b) => b - a) as [number, number]
  return (high + 0.05) / (low + 0.05)
}
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const GROUNDS = [
  'background',
  'card',
  'muted',
  'muted-hover',
  'ground',
  'row',
  'row-hover',
  'chosen',
]

describe.each(['light', 'dark'] as const)('the %s theme', (theme) => {
  it.each([
    ['foreground', GROUNDS],
    ['muted-foreground', GROUNDS],
    // What is chosen has these two the other way round.
    ['background', ['foreground']],
    ['destructive', ['background', 'card', 'ground', 'row']],
    ['success', ['background', 'card', 'ground', 'row']],
    ['primary-foreground', ['primary', 'primary-hover']],
  ])('has readable text in %s', (text, backgrounds) => {
    for (const background of backgrounds) {
      const ratio = contrast(colour(text, theme), colour(background, theme))
      expect(ratio, background).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each([
    ['input', ['background', 'card', 'muted', 'ground', 'row']],
    ['ring', ['background', 'card', 'muted', 'ground', 'row', 'chosen']],
    // Where the yellow of a progress line ends.
    ['track', ['primary']],
    ['mark', ['background', 'card', 'ground', 'row', 'chosen', 'mark-foreground']],
  ])('has visible lines in %s', (line, backgrounds) => {
    for (const background of backgrounds) {
      const ratio = contrast(colour(line, theme), colour(background, theme))
      expect(ratio, background).toBeGreaterThanOrEqual(3)
    }
  })

  it('gives Windows the colours of the page', () => {
    for (const [name, value] of Object.entries(WINDOW_COLOURS[theme])) {
      expect(value).toBe(colour(name, theme))
    }
  })
})
