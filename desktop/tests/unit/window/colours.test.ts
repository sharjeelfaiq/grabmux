import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrast } from '../../../../shared/tests/contrast'
import { WINDOW_COLOURS } from '../../../src/main/window/window-colours'

const styles = readFileSync(
  join(import.meta.dirname, '../../../src/renderer/src/styles.css'),
  'utf8',
)

/** Only the colours for more contrast. */
const stronger = styles.slice(styles.indexOf('prefers-contrast: more'))

function colour(name: string, theme: 'light' | 'dark', from = styles): string {
  const value = new RegExp(`--color-${name}: ([^;]+);`).exec(from)?.[1] ?? ''
  const found = value.match(/#[0-9a-f]{6}/g) ?? []
  const used = theme === 'dark' ? (found[1] ?? found[0]) : found[0]
  if (!used) throw new Error(`No colour ${name}`)
  return used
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
    // Of a line on a picture, which can have any colour.
    ['line-edge', ['primary']],
    ['mark', ['background', 'card', 'ground', 'row', 'chosen', 'mark-foreground']],
  ])('has visible lines in %s', (line, backgrounds) => {
    for (const background of backgrounds) {
      const ratio = contrast(colour(line, theme), colour(background, theme))
      expect(ratio, background).toBeGreaterThanOrEqual(3)
    }
  })

  it('has darker words and lines for more contrast', () => {
    const words = colour('muted-foreground', theme, stronger)
    for (const ground of GROUNDS)
      expect(contrast(words, colour(ground, theme)), ground).toBeGreaterThanOrEqual(7)
    for (const line of ['border', 'input'])
      for (const ground of ['background', 'card', 'muted', 'ground', 'row'])
        expect(
          contrast(colour(line, theme, stronger), colour(ground, theme)),
          `${line} on ${ground}`,
        ).toBeGreaterThanOrEqual(3)
  })

  it('gives Windows the colours of the page', () => {
    for (const [name, value] of Object.entries(WINDOW_COLOURS[theme])) {
      expect(value).toBe(colour(name, theme))
    }
  })
})
