import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const root = join(import.meta.dirname, '../..')

it('names a test that exists for every way into Grabmux', () => {
  const page = readFileSync(join(root, 'docs/security.md'), 'utf8')
  const table = page.split('## What is protected, and how')[1]!.split('\n## ')[0]!
  const rows = table.split('\n').filter((line) => line.startsWith('|'))
  expect(rows.length).toBeGreaterThan(10)
  for (const row of rows.slice(2)) {
    const tests = [...row.split('|')[4]!.matchAll(/`([^`]+)`/g)].map(([, file]) => file!)
    expect(tests, row).not.toEqual([])
    expect(tests.filter((file) => !existsSync(join(root, file)))).toEqual([])
  }
})
