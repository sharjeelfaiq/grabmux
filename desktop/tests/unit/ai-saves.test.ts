import { beforeEach, expect, it, vi } from 'vitest'
import type { Outside } from '../../src/main/outside/outside'
import type { OutsideSave, SaveResult } from '../../src/main/outside/outside-save'
import { AiSaves } from '../../src/main/ai/ai-saves'

const HOUR = 60 * 60 * 1000
const link = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
let settings: { aiApps: boolean; aiRequests: number[]; get: () => { aiApps: boolean } }
let now: number
let started: OutsideSave[]
let saves: AiSaves

beforeEach(() => {
  settings = { aiApps: true, aiRequests: [], get: () => ({ aiApps: settings.aiApps }) }
  now = 10 * HOUR
  started = []
  const save = vi.fn((_wish: unknown, onChange: () => void) => {
    const one = { title: 'A video', progress: null, done: new Promise(() => {}) }
    started.push(one as unknown as OutsideSave)
    queueMicrotask(onChange)
    return one
  })
  const outside = { around: { settings }, save } as unknown as Outside
  saves = new AiSaves(outside, () => now)
})
const end = (one: OutsideSave, result: Partial<SaveResult> = {}) =>
  (one.result = { saved: [], ...result })

it('looks at the setting each time', () => {
  expect(() => saves.checkAllowed()).not.toThrow()
  settings.aiApps = false
  expect(() => saves.checkAllowed()).toThrow('has not allowed AI apps')
})

it('saves five videos at once and no more', async () => {
  for (let count = 0; count < 5; count++) await saves.start(link, undefined)
  await expect(saves.start(link, undefined)).rejects.toThrow('already saving 5 videos')
  end(started[0]!)
  await saves.start(link, undefined)
  expect(started).toHaveLength(6)
})

it('allows forty videos in an hour, also after a new start', async () => {
  settings.aiRequests = Array.from({ length: 40 }, (_, place) => now - HOUR + (place + 1) * 60_000)
  await expect(saves.start(link, undefined)).rejects.toThrow('Try again in 1 min')
  expect(started).toEqual([])
  now += 60_000
  await saves.start(link, undefined)
  expect(settings.aiRequests).toHaveLength(40)
  await expect(saves.start(link, undefined)).rejects.toThrow('40 videos in an hour')
})

it('does not lock somebody out when the clock of the PC was wrong', async () => {
  settings.aiRequests = Array.from({ length: 40 }, () => now + 1000 * HOUR)
  await saves.start(link, undefined)
  expect(settings.aiRequests).toEqual([now])
})

it('says what became of a video', async () => {
  const one = await saves.start(link, { kind: 'audio' })
  expect(saves.find(one.id)).toBe(one)
  expect(() => saves.find('00000000')).toThrow('does not know')
  expect(saves.describe(one)).toMatchObject({ state: 'saving', title: 'A video', files: [] })
  end(one.save, { problem: { kind: 'bot-check', message: 'YouTube asks for a bot check.' } })
  expect(saves.describe(one)).toMatchObject({
    state: 'not saved',
    percent: null,
    message: 'YouTube asks for a bot check.',
  })
  const file = '/videos/A video.mp4'
  end(one.save, { saved: [{ title: 'A video', link, file, bytes: 1, notes: ['No cover.'] }] })
  expect(saves.describe(one)).toMatchObject({ state: 'saved', files: [file], message: 'No cover.' })
})

it('forgets the oldest ones that are over', async () => {
  const first = await saves.start(link, undefined)
  for (let count = 0; count < 50; count++) {
    end(started.at(-1)!)
    now += HOUR
    await saves.start(link, undefined)
  }
  expect(() => saves.find(first.id)).toThrow('does not know')
})
