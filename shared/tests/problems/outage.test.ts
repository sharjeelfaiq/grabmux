import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FAILURES } from '@shared/facts/problems/failures'
import {
  isOver,
  MAX_NOTICE_FILE,
  noticeFileSchema,
  outageFix,
  outageText,
  readNotice,
  type OutageNews,
} from '@shared/facts/problems/outage'

const notice = {
  id: '2026-12-25-youtube',
  site: 'YouTube',
  fails: 'Many videos cannot be read.',
  since: '2026-12-25',
  until: '2027-01-08',
  fixedIn: { windows: null, android: null, engine: null },
  failures: ['extraction', 'a-kind-of-a-later-version'],
}
const file = (change: object = {}, version = 1) =>
  JSON.stringify({ version, notice: { ...notice, ...change } })

describe('the file that is published', () => {
  const text = readFileSync(join(import.meta.dirname, '../../../notice.json'), 'utf8')
  it('is right, and names only failures that Grabmux knows', () => {
    const { data, error } = noticeFileSchema.safeParse(JSON.parse(text))
    expect(error).toBeUndefined()
    expect(Object.keys(FAILURES)).toEqual(expect.arrayContaining(data!.notice?.failures ?? []))
    expect(text.length).toBeLessThanOrEqual(MAX_NOTICE_FILE)
  })
})

describe('readNotice', () => {
  it('reads a notice, also one with fields of a later version', () => {
    expect(readNotice(file())).toEqual(notice)
    expect(readNotice(file({ more: 'x' }))).toEqual(notice)
  })

  it('knows a file without a notice', () => {
    expect(readNotice('{ "version": 1, "notice": null }')).toBeNull()
  })

  it.each([
    ['nothing', ''],
    ['half a file', file().slice(0, 80)],
    ['a web page', '<!doctype html><title>404</title>'],
    ['a list', '[]'],
    ['a later kind of file', file({}, 2)],
    ['a file that is too large', file() + ' '.repeat(MAX_NOTICE_FILE)],
    ['a text that is too long', file({ fails: 'a'.repeat(201) })],
    ['a link', file({ fails: 'See https://evil.example/fix' })],
    ['an address without https', file({ fails: 'Go to evil.example now' })],
    ['HTML', file({ fails: '<b>Update</b>' })],
    ['a command', file({ fails: 'Run del C:\\ | more' })],
    ['a second line', file({ fails: 'One\nTwo' })],
    ['letters that change the direction', file({ site: 'You\u202eTube' })],
    ['no end', file({ until: undefined })],
    ['an end that is too far away', file({ until: '2027-06-01' })],
    ['an end before the start', file({ until: '2026-12-01' })],
    ['a wrong date', file({ since: '25 December' })],
    ['a wrong version', file({ fixedIn: { ...notice.fixedIn, windows: 'latest' } })],
  ])('ignores %s', (_name, text) => expect(readNotice(text)).toBeNull())
})

it('ends after its last day', () => {
  expect(isOver(notice, new Date('2027-01-08T23:59:00Z'))).toBe(false)
  expect(isOver(notice, new Date('2027-01-09T00:00:00Z'))).toBe(true)
})

it('says what is wrong, since when, and whether a fix is out', () => {
  expect(outageText(notice)).toBe(
    'Many videos cannot be read. This began on 25 December 2026 and has nothing to do with your device.',
  )
  const fix = (fix: OutageNews['fix']) => outageFix({ ...notice, fix, isClosed: false })
  expect(fix(null)).toBe('There is no fix yet.')
  expect(fix({ name: 'engine', version: '2026.12.30' })).toContain('yt-dlp 2026.12.30 fixes it')
  expect(fix({ name: 'app', version: '1.5.1' })).toContain('Grabmux 1.5.1 fixes it')
})
