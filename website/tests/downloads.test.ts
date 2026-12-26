import { expect, test } from 'vitest'
import {
  addCount,
  countDownloads,
  downloadsText,
  isOldCount,
  readmePicture,
  recordPage,
  SHOWN_FROM,
  totalOf,
  type CountedRelease,
} from '../src/lib/downloads'

const release = (tag_name: string, files: Record<string, number | undefined>): CountedRelease => ({
  ...{ tag_name, draft: false, prerelease: false },
  assets: Object.entries(files).map(([name, download_count]) => ({ name, download_count })),
})
const windows = release('1.6.0', {
  'Grabmux-Setup-1.6.0.exe': 30,
  'Grabmux-Setup-1.6.0.exe.blockmap': 500,
  'latest.yml': 9000,
})
const android = release('android-1.0.0', { 'Grabmux-1.0.0.apk': 12, 'SHA256SUMS.txt': 70 })

test('counts only the apps of published versions, for each system', () => {
  const draft = { ...release('android-0.0.0', { 'test.apk': 5 }), draft: true }
  const early = { ...release('1.7.0', { 'Grabmux-Setup-1.7.0.exe': 5 }), prerelease: true }
  const counts = countDownloads([windows, android, draft, early])!
  expect(counts).toEqual({ 'Windows 1.6.0': 30, 'Android 1.0.0': 12 })
  expect([totalOf(counts), totalOf(counts, 'Windows'), totalOf(counts, 'Android')]).toEqual([
    42, 30, 12,
  ])
})

test('never takes a missing number for zero', () => {
  expect(countDownloads([windows, release('1.5.0', { 'a.exe': undefined })])).toBeNull()
  expect(countDownloads([])).toBeNull()
  expect(downloadsText(null)).toBeNull()
})

test('says the number only when there are enough', () => {
  expect(downloadsText(SHOWN_FROM - 1)).toBeNull()
  expect(downloadsText(1240)).toBe('Downloaded 1,240 times from GitHub')
  expect(readmePicture(SHOWN_FROM - 1)).not.toContain('<text')
  expect(readmePicture(1240)).toContain('>Downloaded 1,240 times from GitHub</text>')
})

test('builds the website again for a number that is missing or a week old', () => {
  const today = new Date('2027-01-20T10:00:00Z')
  const page = (day: string) => `<p data-counted="${day}">`
  expect(isOldCount('', 999, today)).toBe(false)
  expect(isOldCount('', null, today)).toBe(false)
  expect(isOldCount('', 1000, today)).toBe(true)
  expect(isOldCount(page('2027-01-14'), 1000, today)).toBe(false)
  expect(isOldCount(page('2027-01-12'), 1000, today)).toBe(true)
})

test('writes down the totals and what is new since the last time', () => {
  const first = addCount([], { date: '2027-01-04', counts: { 'Windows 1.6.0': 1000 } })
  const counts = { 'Windows 1.6.0': 1100, 'Android 1.0.0': 50 }
  const early = addCount(first, { date: '2027-01-11', counts: { 'Windows 1.6.0': 1001 } })
  const history = addCount(early, { date: '2027-01-11', counts })
  expect(history).toHaveLength(2)
  const page = recordPage(history)
  expect(page).toContain('| 2027-01-11 | 1,100 | +100 | 50 | +50 | 1,150 | +150 |')
  expect(page).toContain('| 2027-01-04 | 1,000 | - | 0 | - | 1,000 | - |')
  expect(page).toContain('| Android 1.0.0 | 50 | +50 |')
  expect(page.indexOf('| 2027-01-11')).toBeLessThan(page.indexOf('| 2027-01-04'))
})
