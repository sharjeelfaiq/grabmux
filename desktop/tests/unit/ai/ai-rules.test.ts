import { beforeEach, expect, it } from 'vitest'
import type { AiDeed } from '@shared/api'
import { AiRules } from '../../../src/main/ai/ai-rules'

const HOUR = 60 * 60 * 1000
const MINUTE = 60_000
let given: { aiApps: boolean; aiSavedVideos: boolean; noticeRead: boolean }
let settings: {
  aiRequests: number[]
  aiLooks: number[]
  aiDeeds: AiDeed[]
  aiConnectedAt: number | null
}
let now: number
let rules: AiRules

beforeEach(() => {
  now = 10 * HOUR
  given = { aiApps: true, aiSavedVideos: true, noticeRead: true }
  settings = { aiRequests: [], aiLooks: [], aiDeeds: [], aiConnectedAt: null }
  const store = Object.assign(settings, { get: () => given })
  rules = new AiRules(store as unknown as ConstructorParameters<typeof AiRules>[0], () => now)
})

it('looks at both switches and at the notice each time', () => {
  expect(() => rules.checkSavedAllowed()).not.toThrow()
  given.aiSavedVideos = false
  expect(() => rules.checkAllowed()).not.toThrow()
  expect(() => rules.checkSavedAllowed()).toThrow('look into saved videos')
  // The second one means nothing without the first.
  given = { ...given, aiApps: false, aiSavedVideos: true }
  expect(() => rules.checkSavedAllowed()).toThrow('has not allowed AI apps to use')
  given = { ...given, aiApps: true, noticeRead: false }
  expect(() => rules.checkAllowed()).toThrow('shows a short notice')
})

it('asks sites forty times in an hour, also after a new start', () => {
  settings.aiRequests = Array.from({ length: 40 }, (_, i) => now - HOUR + (i + 1) * MINUTE)
  expect(() => rules.count()).toThrow('Try again in 1 min')
  now += MINUTE
  rules.count()
  expect(settings.aiRequests).toHaveLength(40)
  expect(() => rules.count()).toThrow('40 times in an hour')
  // No site is asked for a picture of a saved video.
  rules.countLook()
})

it('looks at sixty pictures in an hour', () => {
  for (let i = 0; i < 60; i++) rules.countLook()
  expect(() => rules.countLook()).toThrow('60 pictures')
  rules.count()
  now += HOUR
  rules.countLook()
  expect(settings.aiLooks).toEqual([now])
})

it('does not lock somebody out when the clock of the PC was wrong', () => {
  settings.aiRequests = Array.from({ length: 40 }, () => now + 1000 * HOUR)
  rules.count()
  expect(settings.aiRequests).toEqual([now])
})

it('remembers what was done last, without what a title could do', () => {
  for (let i = 0; i < 25; i++) rules.note('read', `Video ${i}`)
  now++
  rules.note('save', `Evil\u202e\u200b\u001b[2J${'x'.repeat(500)}`)
  const { aiDeeds } = settings
  expect(aiDeeds).toHaveLength(20)
  expect(aiDeeds[0]).toMatchObject({ at: now, did: 'save' })
  expect(aiDeeds[0]!.about).toMatch(/^Evil \[2Jx+$/)
  expect(aiDeeds[0]!.about).toHaveLength(200)
  expect(aiDeeds[1]).toMatchObject({ did: 'read', about: 'Video 24' })
})

it('ends what is running when the user stops all, and not what comes later', () => {
  const before = rules.patience()
  rules.stop()
  expect(before.aborted).toBe(true)
  expect(rules.patience().aborted).toBe(false)
})
