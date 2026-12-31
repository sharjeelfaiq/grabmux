import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { SITE_IDS } from '@shared/facts/sites/sites'
import {
  isOpen,
  lostDays,
  readList,
  startOf,
  type Breakage,
  type BreakageList,
} from '../../../scripts/breakage-list'
import { table } from '../../../scripts/breakages'

const docs = join(import.meta.dirname, '../../../../docs')
const text = readFileSync(join(docs, 'breakages.json'), 'utf8')
const YT_DLP = 'https://github.com/yt-dlp/yt-dlp'

type Repair = Breakage['repairs'][number]
const repair = (changes: Partial<Repair> = {}): Repair => ({
  link: `${YT_DLP}/pull/2`,
  ready: '2026-03-02T12:00Z',
  approved: '2026-03-03T00:00Z',
  preview: '2026.03.04.120000',
  stable: '2026.03.11',
  ...changes,
})
const breakage = (changes: Partial<Breakage> = {}): Breakage => ({
  site: 'twitch',
  function: 'clips',
  partial: false,
  note: 'No clip could be read',
  reports: [`${YT_DLP}/issues/1`],
  reported: '2026-03-01T12:00Z',
  noticed: null,
  repairs: [repair()],
  ...changes,
})
/** The same as the script reads it, so each example also has to be valid. */
const listOf = (...breakages: Breakage[]): BreakageList =>
  readList(
    JSON.stringify({
      from: '2025-12-30',
      to: '2026-03-31',
      stable: { '2026.03.11': '2026-03-11T12:00Z', '2026.03.21': '2026-03-21T12:00Z' },
      breakages,
    }),
  )
const lost = (list: BreakageList, year = 2026) => ({
  stable: lostDays(list, 'twitch', year, 'stable'),
  preview: lostDays(list, 'twitch', year, 'preview'),
})

it('counts from the report until people could have the repair', () => {
  expect(lost(listOf(breakage()))).toEqual({
    stable: { full: 10, partial: 0 },
    preview: { full: 3, partial: 0 },
  })
})

it('takes a day without a time as its noon', () => {
  const list = listOf(breakage({ reported: '2026-03-01' }))
  expect(lost(list)).toEqual(lost(listOf(breakage())))
})

it('begins with a repair that came before the report', () => {
  const list = listOf(breakage({ reported: '2026-03-10T12:00Z' }))
  expect(startOf(list.breakages[0]!)).toBe(Date.parse('2026-03-02T12:00Z'))
  expect(lost(list)).toMatchObject({ stable: { full: 9 }, preview: { full: 2 } })
})

it('loses nothing in a Preview that had the repair before the first sign', () => {
  const list = listOf(
    breakage({ reported: '2026-03-10T12:00Z', repairs: [repair({ ready: null })] }),
  )
  expect(lost(list)).toMatchObject({ stable: { full: 1 }, preview: { full: 0 } })
})

it('ends with the last of two tries', () => {
  const second = repair({
    link: `${YT_DLP}/pull/3`,
    ready: '2026-03-12T12:00Z',
    approved: '2026-03-13T00:00Z',
    preview: '2026.03.13.120000',
    stable: '2026.03.21',
  })
  const list = listOf(breakage({ repairs: [repair(), second] }))
  expect(lost(list)).toMatchObject({ stable: { full: 20 }, preview: { full: 12 } })
})

it('counts one without a version until the last day of the list', () => {
  const waiting = repair({ approved: null, preview: null, stable: null })
  for (const repairs of [[], [waiting]]) {
    const list = listOf(breakage({ repairs }))
    expect(isOpen(list.breakages[0]!)).toBe(true)
    expect(lost(list)).toMatchObject({ stable: { full: 30.5 }, preview: { full: 30.5 } })
  }
  const early = listOf(breakage({ repairs: [repair({ stable: null })] }))
  expect(lost(early)).toMatchObject({ stable: { full: 30.5 }, preview: { full: 3 } })
})

it('counts a day once, also with two breakages', () => {
  const later = breakage({ reported: '2026-03-06T12:00Z', repairs: [repair({ ready: null })] })
  expect(lost(listOf(breakage(), later)).stable).toEqual({ full: 10, partial: 0 })
  const long = breakage({ partial: true, reported: '2026-02-24T12:00Z' })
  expect(lost(listOf(breakage(), long)).stable).toEqual({ full: 10, partial: 5 })
})

it('gives each year its own days', () => {
  const list = listOf(breakage({ reported: '2025-12-30' }))
  expect(lost(list, 2025).stable.full).toBe(1.5)
  expect(lost(list).stable.full).toBe(69.5)
})

it('counts a fault of one Preview only there', () => {
  const list = listOf(breakage({ onlyPreview: true, repairs: [repair({ stable: null })] }))
  expect(isOpen(list.breakages[0]!)).toBe(false)
  expect(lost(list)).toMatchObject({ stable: { full: 0 }, preview: { full: 3 } })
})

it('takes one that nobody reported, once Grabmux has seen it', () => {
  const list = listOf(breakage({ reports: [], reported: null, noticed: '2026-03-01' }))
  expect(lost(list).stable.full).toBe(10)
})

it.each<[string, Partial<Breakage>]>([
  ['another site', { site: 'tumblr' as Breakage['site'] }],
  ['a link to a person', { reports: ['https://github.com/somebody'] }],
  ['a link to another project', { reports: ['https://github.com/other/yt-dlp/issues/1'] }],
  ['a report without its time', { reported: null }],
  ['one that nobody saw', { reports: [], reported: null }],
  ['one after the last day', { reported: '2026-04-02', repairs: [] }],
  ['a repair before it was ready', { repairs: [repair({ ready: '2026-03-03T06:00Z' })] }],
  ['a version that is older', { repairs: [repair({ preview: '2026.03.02.230000' })] }],
  ['a version without a time', { repairs: [repair({ stable: '2026.03.12' })] }],
  ['a version of something never taken', { repairs: [repair({ approved: null })] }],
])('refuses %s', (_name, changes) => {
  expect(() => listOf(breakage(changes))).toThrow()
})

it('has a valid list, in order and with nobody in it', () => {
  const list = readList(text)
  expect(SITE_IDS).toHaveLength(17)
  expect(list.breakages.map(startOf)).toEqual(list.breakages.map(startOf).toSorted((a, b) => a - b))
  const links = text.match(/https?:[^"\s]+/g) ?? []
  expect(links.filter((link) => !link.startsWith('https://github.com/yt-dlp/'))).toEqual([])
  expect(text).not.toMatch(/@/)
  const reports = list.breakages.flatMap((one) => one.reports)
  expect(new Set(reports).size).toBe(reports.length)
})

it('shows the numbers of the list in its document', () => {
  const words = (table: string) => table.replace(/-+/g, '-').replace(/ +/g, ' ')
  const page = readFileSync(join(docs, 'breakages.md'), 'utf8')
  expect(words(page)).toContain(words(table(readList(text))))
})
