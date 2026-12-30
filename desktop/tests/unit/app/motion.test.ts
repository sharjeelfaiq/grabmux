import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const read = (path: string) => readFileSync(join(import.meta.dirname, '../../../..', path), 'utf8')
const design = read('docs/design/README.md')
const styles = read('desktop/src/renderer/src/motion.css')

/** What the table under Motion says about Windows. */
const inDesign = (name: string) =>
  new RegExp(`^\\| ${name} +\\| \`([^\`]+)\``, 'm').exec(design)?.[1]?.replace(' ms', 'ms')
const inStyles = (name: string) =>
  new RegExp(`--${name}: (?:cubic-bezier\\()?([^;)]+)`).exec(styles)?.[1]

it.each([
  ['Fade', 'motion-fade'],
  ['Short', 'motion-short'],
  ['Long', 'motion-long'],
  ['Comes', 'ease-comes'],
  ['Moves', 'ease-moves'],
])('%s is as in docs/design', (name, token) => {
  expect(inDesign(name)).toBeTruthy()
  expect(inStyles(token)).toBe(inDesign(name))
})

/** Where a spring is after so many seconds, from 0 to 1. */
function springAt(damping: number, stiffness: number, seconds: number): number {
  const speed = Math.sqrt(stiffness)
  const swing = speed * Math.sqrt(1 - damping ** 2)
  const angle = swing * seconds
  const rest = Math.cos(angle) + ((damping * speed) / swing) * Math.sin(angle)
  return 1 - Math.exp(-damping * speed * seconds) * rest
}

it('moves a small part with the spring Press of docs/design, and by less than a tenth too far', () => {
  const row = /^\| Press +\| `([\d.]+)` +\| `(\d+)`/m.exec(design)!.slice(1).map(Number)
  const seconds = parseInt(inStyles('motion-press')!) / 1000
  const points = /--ease-press: linear\(([^)]+)\)/.exec(styles)![1]!.split(',').map(Number)
  const [damping, stiffness] = row as [number, number]
  for (const [at, point] of points.slice(0, -1).entries()) {
    const time = (seconds * at) / (points.length - 1)
    expect(point).toBeCloseTo(springAt(damping, stiffness, time), 2)
  }
  expect(points.at(-1)).toBe(1)
  expect(Math.max(...points)).toBeLessThan(1.1)
})

it('has the sizes of type of docs/design, and no others', () => {
  const css = read('desktop/src/renderer/src/styles.css')
  const sizes = [...css.matchAll(/--text-(\w+): (\d+)px;/g)].map(
    ([, name, size]) => `${name} ${size}`,
  )
  const rows = [...design.matchAll(/^\| \w+ +\| `(\d+)` as `text-(\w+)`/gm)]
  expect(sizes.sort()).toEqual(rows.map(([, size, name]) => `${name} ${size}`).sort())
})

it('never goes past its place anywhere else', () => {
  const curves = [...styles.matchAll(/cubic-bezier\(([^)]+)\)/g)].map(([, points]) =>
    points!.split(',').map(Number),
  )
  expect(curves).toHaveLength(2)
  for (const curve of curves) expect(curve.every((point) => point >= 0 && point <= 1)).toBe(true)
})
