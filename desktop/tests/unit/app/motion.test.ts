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

it('never goes past its place', () => {
  const curves = [...styles.matchAll(/cubic-bezier\(([^)]+)\)/g)].map(([, points]) =>
    points!.split(',').map(Number),
  )
  expect(curves).toHaveLength(2)
  for (const curve of curves) expect(curve.every((point) => point >= 0 && point <= 1)).toBe(true)
})
