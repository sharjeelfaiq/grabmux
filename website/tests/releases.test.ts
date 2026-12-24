import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeEach, expect, test } from 'vitest'
import { readReleases } from '../src/lib/releases'

/** The part of a saved answer that the tests change. */
interface Release {
  tag_name: string
  draft: boolean
  published_at: string | null
  body: string
  assets: { name: string; digest: string | null; browser_download_url: string }[]
}
const saved = readFileSync(path.join(import.meta.dirname, 'saved-releases.json'), 'utf8')
let answers: { latest: Release; all: Release[] }
beforeEach(() => void (answers = JSON.parse(saved) as typeof answers))

test('reads the newest installer', () => {
  expect(readReleases(answers).newest).toEqual({
    version: '1.5.0',
    publishedAt: '2026-12-24T16:01:09Z',
    page: 'https://github.com/sharjeelfaiq/grabmux/releases/tag/1.5.0',
    name: 'Grabmux-Setup-1.5.0.exe',
    url: 'https://github.com/sharjeelfaiq/grabmux/releases/download/1.5.0/Grabmux-Setup-1.5.0.exe',
    bytes: 238460764,
    sha256: '57f5ad016c1c84e7279206be992b4da74387ca787319b65ea653a93731497e40',
  })
})

test('lists published versions, newest first, with only their own news', () => {
  const { versions } = readReleases(answers)
  expect(versions.map(({ version }) => version)).toEqual(['1.5.0', '1.4.1', '1.4.0', '1.3.0'])
  expect(versions[1]!.notes).toMatch(/^- Grabmux has its own icon/)
  expect(versions[1]!.notes).not.toContain('light and a dark theme')
  expect(versions[3]!.notes).toMatch(/^- Saves the best quality/)
})

test('leaves out a draft', () => {
  answers.all[0]!.draft = true
  expect(readReleases(answers).versions[0]!.version).toBe('1.4.1')
})

test('leaves out versions for Android, also when they are the newest', () => {
  const android = {
    ...answers.all[0]!,
    tag_name: 'android-1.0.0',
    published_at: '2027-01-31T10:00:00Z',
    html_url: 'https://github.com/sharjeelfaiq/grabmux/releases/tag/android-1.0.0',
    assets: [],
  }
  const without = readReleases(answers)
  answers.all.unshift(android)
  expect(readReleases(answers)).toEqual(without)
})

test('stops when a version for Android was marked as the latest one', () => {
  answers.latest.tag_name = 'android-1.0.0'
  expect(() => readReleases(answers)).toThrow()
})

test.each<[string, (release: Release) => void]>([
  ['the newest version is a draft', (release) => (release.draft = true)],
  ['the installer is missing', (release) => (release.assets = [])],
  ['the checksum is missing', (release) => (release.assets[0]!.digest = null)],
  ['the checksum is another kind', (release) => (release.assets[0]!.digest = 'md5:1234')],
  [
    'the installer is somewhere else',
    (release) => (release.assets[0]!.browser_download_url = 'https://example.com/Grabmux.exe'),
  ],
])('stops when %s', (_, change) => {
  change(answers.latest)
  expect(() => readReleases(answers)).toThrow()
})

test('stops when GitHub answers with something else', () => {
  expect(() => readReleases({ message: 'API rate limit exceeded' })).toThrow()
})
