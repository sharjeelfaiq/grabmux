import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// These rules are explained in docs/security.md. Update both together.
const root = join(import.meta.dirname, '../../src')
const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.(tsx?|html|css)$/.test(name))
  .map((name) => ({
    name: name.replaceAll('\\', '/'),
    text: readFileSync(join(root, name), 'utf8'),
  }))
const filesWith = (pattern: RegExp) =>
  files.filter(({ text }) => pattern.test(text)).map(({ name }) => name)

it('starts programs in two reviewed places, and never through a shell', () => {
  expect(filesWith(/child_process/).sort()).toEqual([
    'main/engines/install.ts',
    'main/process/run-program.ts',
  ])
  expect(filesWith(/shell: true|(?<!\.)\bexec\(|execSync|\beval\(|new Function/)).toEqual([])
})

it('names no web address except YouTube, GitHub, our website, two extension pages and this PC', () => {
  const hosts = files.flatMap(({ text }) =>
    [...text.matchAll(/(?:https?|wss?):\/\/([\w.-]+)/g)].map((match) => match[1]),
  )
  expect([...new Set(hosts)].sort()).toEqual([
    '127.0.0.1',
    'addons.mozilla.org',
    'api.github.com',
    'chromewebstore.google.com',
    'github.com',
    'grabmux.app',
    'i.ytimg.com',
    'www.youtube.com',
  ])
})

it('opens web pages in one reviewed place', () => {
  expect(filesWith(/openExternal/)).toEqual(['main/index.ts'])
  expect(filesWith(/\.openPage\(/)).toEqual(['main/backend/backend.ts'])
})

it('gives the page no way to insert raw HTML', () => {
  expect(filesWith(/dangerouslySetInnerHTML|innerHTML/)).toEqual([])
})
