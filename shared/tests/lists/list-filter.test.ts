import { describe, expect, it } from 'vitest'
import type { ListEntry } from '@shared/api'
import {
  filterFor,
  inOrder,
  isRoughDay,
  NO_FILTER,
  readLength,
  yearsOf,
  type ListFilter,
} from '@shared/facts/lists/list-filter'

const NOW = Date.UTC(2026, 11, 25)
const entry = (id: string, more: Partial<ListEntry> = {}): ListEntry => ({
  id,
  title: `Video ${id}`,
  durationSeconds: 60,
  publishedOn: '2026-12-24',
  thumbnailUrl: null,
  problem: null,
  list: null,
  channel: null,
  ...more,
})
const matches = (filter: Partial<ListFilter>, more: Partial<ListEntry>) =>
  filterFor({ ...NO_FILTER, ...filter }, NOW)(entry('a', more))

describe('the filter', () => {
  it.each([
    ['kite', true],
    ['  KITES   sea ', true],
    ['sea kites', true],
    ['uber', true],
    ['kites land', false],
    ['', true],
  ])('finds the words "%s"', (words, isFound) => {
    expect(matches({ words }, { title: '\u00dcber kites at sea' })).toBe(isFound)
  })

  it('finds words of other scripts, and no words in a video without a name', () => {
    expect(matches({ words: '\u51e7' }, { title: '\u51e7\u3092\u4f5c\u308b' })).toBe(true)
    expect(matches({ words: 'kites' }, { title: null })).toBe(false)
  })

  it.each([
    [{ shortest: '1' }, 60, true],
    [{ shortest: '1' }, 59, false],
    [{ longest: '1:30' }, 90, true],
    [{ longest: '1:30' }, 91, false],
    [{ shortest: '1', longest: '2' }, 121, false],
    [{ shortest: '1', longest: '2' }, null, undefined],
    // Nobody can say what this means, so it is no limit.
    [{ shortest: 'long' }, 5, true],
  ])('with %j and %s seconds answers %s', (filter, durationSeconds, expected) => {
    expect(matches(filter, { durationSeconds })).toBe(expected)
  })

  it.each([
    ['week', '2026-12-18', true],
    ['week', '2026-12-17', false],
    ['month', '2026-11-25', true],
    ['year', '2025-12-24', false],
    ['2025', '2025-12-31', true],
    ['2025', '2026-01-01', false],
    ['2025', null, undefined],
    ['any', null, true],
  ] as const)('with %s and the day %s answers %s', (period, publishedOn, expected) => {
    expect(matches({ period }, { publishedOn })).toBe(expected)
  })

  it('combines all of them, and asks for nothing that cannot change the answer', () => {
    const both = { words: 'kites', shortest: '2', period: '2026' } as const
    const title = 'Kites'
    expect(matches(both, { title, durationSeconds: 120 })).toBe(true)
    expect(matches(both, { title, durationSeconds: 60 })).toBe(false)
    expect(matches(both, { title, durationSeconds: 60, publishedOn: null })).toBe(false)
    expect(matches(both, { title: 'Boats', durationSeconds: null })).toBe(false)
    expect(matches(both, { title, durationSeconds: null })).toBeUndefined()
  })
})

it.each([
  ['', null],
  [' 5 ', 300],
  ['2.5', 150],
  ['2,5', 150],
  ['0', 0],
  ['1:30', 90],
  ['1:02:03', 3723],
  ['1:75', undefined],
  ['-3', undefined],
  ['five', undefined],
])('reads the length "%s"', (text, seconds) => expect(readLength(text)).toBe(seconds))

it('puts a list in order, with its places, and those without a date last', () => {
  const list = [
    entry('a', { publishedOn: '2025-01-01' }),
    entry('b', { publishedOn: null }),
    entry('c', { publishedOn: '2026-01-01' }),
    entry('d', { publishedOn: '2025-01-01' }),
  ]
  const names = (order: Parameters<typeof inOrder>[1]) =>
    inOrder(list, order).map(({ entry, place }) => `${place}${entry.id}`)
  expect(names('list')).toEqual(['1a', '2b', '3c', '4d'])
  expect(names('reverse')).toEqual(['1d', '2c', '3b', '4a'])
  expect(names('newest')).toEqual(['1c', '2a', '3d', '4b'])
  expect(list.map(({ id }) => id)).toEqual(['a', 'b', 'c', 'd'])
  expect(yearsOf(list)).toEqual(['2026', '2025'])
})

it('knows which days a list tells only roughly', () => {
  expect(isRoughDay('2026-12-01', NOW)).toBe(false)
  expect(isRoughDay('2026-10-01', NOW)).toBe(true)
})
