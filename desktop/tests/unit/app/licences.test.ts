import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { packageNotices, packageOf } from '../../../scripts/licences'

const root = join(import.meta.dirname, '../../..')

it('names the package of a bundled file', () => {
  expect(packageOf('D:\\app\\node_modules\\react\\index.js')).toBe('react')
  expect(packageOf('/app/node_modules/a/node_modules/@scope/b/c.js?x')).toBe('@scope/b')
  expect(packageOf('/app/src/main/index.ts')).toBeUndefined()
})

it('includes bundled, installed and built-in packages with their licence texts', () => {
  const text = packageNotices(root, ['react'])
  for (const name of ['react', 'better-sqlite3', 'zod', 'electron', 'tailwindcss']) {
    expect(text).toMatch(new RegExp(`^${name} \\d+\\.\\d+\\.\\d+ \\(MIT\\)$`, 'm'))
  }
  expect(text).toMatch(/^@fontsource-variable\/figtree [\d.]+ \(OFL-1\.1\)$/m)
  expect(text).toContain('Permission is hereby granted')
  expect(text).not.toContain('vitest ')
})

it('stops the build when a licence text is missing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'grabmux-licences-'))
  try {
    mkdirSync(join(dir, 'node_modules', '@a', 'bare'), { recursive: true })
    writeFileSync(join(dir, 'node_modules', '@a', 'bare', 'package.json'), '{"version":"1.0.0"}')
    writeFileSync(join(dir, 'package-lock.json'), '{"packages":{"node_modules/@a/bare":{}}}')
    expect(() => packageNotices(dir, [])).toThrow('@a/bare has no licence text')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
