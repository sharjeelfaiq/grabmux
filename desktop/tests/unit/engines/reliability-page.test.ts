import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { isOldResult } from '@shared/facts/engines/age'
import { addResult, resultsSchema } from '@shared/facts/engines/result'
import {
  isSameTest,
  type Results,
  type TestFacts,
  type TestVideo,
} from '../../../scripts/reliability'
import { countResults, readByHand } from '../../../scripts/reliability-page'

const video = (id: string, quality: TestVideo['quality'] = { kind: 'best' }): TestVideo => ({
  id,
  link: `https://www.youtube.com/watch?v=${id}`,
  quality,
})
const videos = [
  video('a'),
  video('b', { kind: 'resolution', resolution: 2160 }),
  video('c'),
  video('d'),
  video('e', { kind: 'audio' }),
]
const results: Results = {
  a: { result: 'passed', file: 'av1 1920x1080, opus' },
  b: { result: 'passed', file: 'vp9 1080x1920, opus' },
  c: {
    result: 'failed',
    reason: 'network: ERROR: [youtube] c: https://secret.example/?ip=1.2.3.4',
  },
  d: { result: 'failed', reason: 'It has 360p instead of 480p' },
  e: { result: 'passed', file: 'opus' },
  // From an earlier list.
  z: { result: 'failed', reason: 'network: x' },
}
const facts: TestFacts = {
  appVersion: '1.5.0',
  engineVersion: '2026.12.12',
  signedIn: false,
  date: '2027-01-20',
  stopped: null,
}

it('counts a finished test, and takes along no video, address or error text', () => {
  const result = countResults(videos, results, facts)
  expect(result).toEqual({
    app: 'Windows',
    date: '2027-01-20',
    appVersion: '1.5.0',
    engineVersion: '2026.12.12',
    connection: 'home',
    signedIn: false,
    planned: 5,
    saved: 3,
    savedLower: 1,
    failures: [
      { kind: 'network', count: 1 },
      { kind: 'other', count: 1 },
    ],
    stopped: null,
  })
  expect(JSON.stringify(result)).not.toMatch(/secret|1\.2\.3|youtube/i)
})

it('says that a test ended early, and refuses one that says nothing about it', () => {
  const some = { a: results['a']! }
  const early = countResults(videos, some, { ...facts, stopped: 'bot-check' })
  expect(early).toMatchObject({ saved: 1, planned: 5, stopped: 'bot-check' })
  expect(() => countResults(videos, some, facts)).toThrow('do not add up')
})

const byHand = ['--android', '1.0.0', '--engine', '2026.12.12', '--date', '2026-12-28']
it('takes a test that was counted by hand on a phone', () => {
  const args = [...byHand, '--saved', '47', '--lower', '2', '--failed', 'network=1']
  expect(readByHand([...args, '--failed', 'extraction=2'])).toMatchObject({
    app: 'Android',
    saved: 47,
    savedLower: 2,
    failures: [
      { kind: 'network', count: 1 },
      { kind: 'extraction', count: 2 },
    ],
  })
  expect(() => readByHand(args), 'one is missing').toThrow('do not add up')
  expect(() => readByHand([...byHand, '--saved', '49', '--failed', 'my own words=1'])).toThrow()
  expect(() => readByHand([])).toThrow()
})

it('keeps every older result, newest first', () => {
  const first = countResults(videos, results, facts)
  const second = {
    ...first,
    date: '2027-02-20',
    saved: 0,
    savedLower: 0,
    stopped: 'other' as const,
  }
  const all = addResult([first], second)
  expect(all).toEqual([second, first])
  expect(addResult(all, { ...first, signedIn: true })).toHaveLength(2)
  expect(addResult(all, { ...first, app: 'Android' })).toHaveLength(3)
})

it('never goes on with the results of another version', () => {
  expect(isSameTest(facts, { ...facts, date: '', stopped: 'other' })).toBe(true)
  expect(isSameTest(facts, { ...facts, engineVersion: '2026.12.30' })).toBe(false)
})

it('calls a result old after 60 days', () => {
  expect(isOldResult('2026-12-23', new Date('2027-02-21T23:59:00Z'))).toBe(false)
  expect(isOldResult('2026-12-23', new Date('2027-02-22T00:00:01Z'))).toBe(true)
})

it('has the results of the website in the right form', () => {
  const file = join(import.meta.dirname, '../../../../website/src/content/reliability.json')
  expect(resultsSchema.parse(JSON.parse(readFileSync(file, 'utf8')))).toContainEqual(
    expect.objectContaining({ app: 'Windows', date: '2026-12-23', planned: 50, saved: 50 }),
  )
})
