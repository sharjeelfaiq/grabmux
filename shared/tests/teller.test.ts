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

it('says whether the user wants notifications, and nothing about nothing', () => {
  const { told, tell, teller } = setUp(false)
  teller.tell(undefined)
  expect(told).toEqual([])
  tell('The queue stopped')
  expect(told).toEqual([{ sound: 'needs-you', mayShow: false }])
})
