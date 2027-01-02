import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from 'vitest'

const styles = (name: string) =>
  readFileSync(path.join(import.meta.dirname, '../src/app', `${name}.css`), 'utf8')

/** The drawn screens of the apps grow with their picture and have the corners of the apps. */
const isDrawn = (value: string) => /cqw|clamp/.test(value)

test.each(['app', 'home', 'docs'])('every corner in %s.css comes from the table', (name) => {
  const values = [...styles(name).matchAll(/border(?:-\w+)*-radius: ([^;]+);/g)].map(
    ([, one]) => one!,
  )
  expect(values.length).toBeGreaterThan(3)
  const strange = values.filter(
    (value) => !isDrawn(value) && !/^((0|var\(--radius-(sm|md|lg|xl)\)) ?)+$/.test(value),
  )
  expect(strange).toEqual([])
})
