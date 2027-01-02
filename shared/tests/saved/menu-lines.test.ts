import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

/** Of a menu that somebody still reads (GM-581). */
const MOST = 14
const TOO_LONG =
  'The menu of a saved video has no room for another line. What gives it to somebody belongs in Send, and what makes a new file out of it in Edit. See "The menu of a saved video" in docs/design/README.md.'

it.each(['desktop/src/renderer/src', 'mobile/src'])(
  'has at most 14 lines for a saved video in %s, whatever it is',
  (app) => {
    const file = join(import.meta.dirname, '../../..', app, 'features/saved/saved-menu.tsx')
    const [, menu = ''] = readFileSync(file, 'utf8').split('<MoreMenu')
    // Every line that is written there, also those that no video has together. A list could hide how many there are.
    expect(menu).not.toContain('.map(')
    const parts = [...menu.matchAll(/<([A-Z]\w*)/g)].map(([, name]) => name!)
    const isKnown = (name: string) =>
      ['MenuGroup', 'MenuButton', 'StepButton', 'Text'].includes(name)
    expect(
      parts.filter((name) => !isKnown(name)),
      'Nobody counts the lines in these.',
    ).toEqual([])
    const lines = menu
      // It stands in place of Send.
      .replace('only && entry(', '')
      .match(/\bentry\(|<(?:Step|Menu)Button\b/g)
    expect(lines?.length).toBeGreaterThan(10)
    expect(lines!.length, TOO_LONG).toBeLessThanOrEqual(MOST)
  },
)
