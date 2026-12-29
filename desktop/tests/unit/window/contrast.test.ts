import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { windowColours } from '../../../src/main/window/window-colours'

const read = (name: string) =>
  readFileSync(join(import.meta.dirname, '../../../src/renderer/src', name), 'utf8')
const namesIn = (text: string) => [
  ...new Set([...text.matchAll(/^\s+(--color-[a-z-]+): /gm)].map(([, name]) => name)),
]
const contrast = read('contrast.css').replace(/\/\*[\s\S]*?\*\//g, '')

it('has a colour of Windows for each colour of the design', () => {
  // This one only darkens the page behind a panel.
  const all = namesIn(read('styles.css')).filter((name) => name !== '--color-backdrop')
  expect(namesIn(contrast).sort()).toEqual(all.sort())
  expect(contrast).not.toMatch(/#[0-9a-f]{3}|rgb|light-dark/i)
})

it('changes nothing without a contrast theme', () => {
  const [before, inside] = contrast.split('@media (forced-colors: active) {')
  expect(before!.trim()).toBe('')
  // The first bracket without a partner is the end of the file.
  let open = 1
  const end = [...inside!].findIndex((sign) => {
    if (sign === '{') open++
    if (sign === '}') open--
    return open === 0
  })
  expect(inside!.slice(end + 1).trim()).toBe('')
})

it('gives the buttons of Windows the colours of its contrast theme', () => {
  const theme = { background: '#2d3236', foreground: '#ffffff' }
  expect(windowColours(false, theme)).toMatchObject({
    backgroundColor: '#2d3236',
    titleBarOverlay: { color: '#2d3236', symbolColor: '#ffffff' },
  })
})
