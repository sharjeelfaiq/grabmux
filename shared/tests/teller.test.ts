import { expect, it } from 'vitest'
import type { Notice } from '../src/backend/notices.ts'
import type { HowToTell } from '../src/backend/options.ts'
import { Teller } from '../src/backend/teller.ts'
import type { Moment } from '../src/sounds.ts'

let now = 0
function setUp(notifications = true) {
  const told: HowToTell[] = []
  const settings = { get: () => ({ notifications }) } as never
  const teller = new Teller({ settings, notify: (_, how) => void told.push(how) }, () => now)
  const tell = (moment: Moment, more: Partial<Notice> = {}) => {
    teller.tell({ title: moment, body: '', page: 'queue', moment, ...more })
    return told.at(-1)!.sound
  }
  return { told, tell, teller }
}

it('has the sound of the moment, and never two at once', () => {
  const { tell } = setUp()
  expect(tell('Downloads wait, and go on by themselves')).toBeNull()
  expect(tell('A download or a recording was saved')).toBe('saved')
  now += 500
  expect(tell('The whole queue was saved')).toBeNull()
  now += 600
  expect(tell('The queue stopped')).toBe('needs-you')
})

it('is heard once for the same problem several times in a row', () => {
  now += 60 * 60_000
  const { tell } = setUp()
  const fail = (problem: Notice['problem']) => tell('A download was not saved', { problem })
  expect(fail('network')).toBe('needs-you')
  now += 5000
  expect(fail('network')).toBeNull()
  expect(tell('The queue stopped', { problem: 'network' })).toBeNull()
  expect(fail('private')).toBe('needs-you')
  now += 5000
  expect(tell('A download or a recording was saved')).toBe('saved')
  now += 5000
  expect(fail('private')).toBe('needs-you')
  // Later it is news again.
  now += 10 * 60_000
  expect(fail('private')).toBe('needs-you')
  // Each stream that was not recorded is another one.
  for (let i = 0; i < 2; i++) {
    now += 5000
    expect(tell('A planned stream was not recorded')).toBe('needs-you')
  }
})

it('says whether the user wants notifications, and nothing about nothing', () => {
  const { told, tell, teller } = setUp(false)
  teller.tell(undefined)
  expect(told).toEqual([])
  tell('The queue stopped')
  expect(told).toEqual([{ sound: 'needs-you', mayShow: false }])
})
