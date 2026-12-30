import { beforeEach, expect, it, vi } from 'vitest'
import type { Outside } from '../../../src/main/outside/outside'
import type { OutsideSave, SaveResult } from '../../../src/main/outside/outside-save'
import type { KeptAiSaves } from '@shared/backend/database/ai-saves'
import type { AiRules } from '../../../src/main/ai/ai-rules'
import { AiSaves } from '../../../src/main/ai/ai-saves'

const HOUR = 60 * 60 * 1000
const link = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
const rules = { count: vi.fn(), note: vi.fn() }
const aiRules = rules as unknown as AiRules
let settings: { aiSaves: KeptAiSaves; get: () => object }
let outside: Outside
let history: { videoId: string; finishedAt: number; file: string }[]
let now: number
let started: OutsideSave[]
let saves: AiSaves

beforeEach(() => {
  vi.resetAllMocks()
  settings = { aiSaves: [], get: () => ({}) }
  now = 10 * HOUR
  started = []
  const save = vi.fn((_wish: unknown, onChange: () => void) => {
    const one = { title: 'A video', progress: null, done: new Promise(() => {}) }
    started.push(one as unknown as OutsideSave)
    queueMicrotask(onChange)
    return one
  })
  history = []
  const backend = { 'history:get': () => Promise.resolve(history) }
  outside = { around: { settings, backend }, save } as unknown as Outside
  saves = new AiSaves(outside, aiRules, () => now)
})
const end = (one: OutsideSave, result: Partial<SaveResult> = {}) =>
  (one.result = { saved: [], ...result })

it('saves five videos at once and no more', async () => {
  for (let count = 0; count < 5; count++) await saves.start(link, undefined)
  await expect(saves.start(link, undefined)).rejects.toThrow('already saving 5 videos')
  end(started[0]!)
  await saves.start(link, undefined)
  expect(started).toHaveLength(6)
})

it('begins nothing once the limit is reached', async () => {
  rules.count.mockImplementation(() => {
    throw new Error('Too often')
  })
  await expect(saves.start(link, undefined)).rejects.toThrow('Too often')
  expect(started).toEqual([])
})

it('stops only what is not over yet', async () => {
  const stopped: number[] = []
  for (let place = 0; place < 3; place++) {
    await saves.start(link, undefined)
    started[place]!.stop = async () => void stopped.push(place)
  }
  end(started[1]!)
  expect(saves.running).toHaveLength(2)
  await saves.stopAll()
  expect(stopped).toEqual([0, 2])
})

it('does not tell whether there is a sign-in', async () => {
  const one = await saves.start(link, undefined)
  const problem = { kind: 'bot-check', message: 'Your sign-in has expired.', forAi: 'It asks.' }
  end(one.save, { problem })
  expect(saves.describe(one)).toMatchObject({
    state: 'not saved',
    message: 'It asks.',
    problem: 'bot-check',
  })
})

it('says what became of a video', async () => {
  const one = await saves.start(link, { kind: 'audio' })
  expect(await saves.look(one.id)).toEqual(saves.describe(one))
  await expect(saves.look('00000000')).rejects.toThrow('does not know')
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
  const early = now
  for (let count = 0; count < 50; count++) {
    end(started.at(-1)!)
    now += HOUR
    await saves.start(link, undefined)
  }
  await expect(saves.look(first.id)).rejects.toThrow('does not know')
  expect(settings.aiSaves.length).toBeLessThanOrEqual(50)
  expect(settings.aiSaves.every(({ at }) => at > early + 24 * HOUR)).toBe(true)
})

it('knows its videos for a day, also after a new start', async () => {
  let finish: (result: SaveResult) => void = () => undefined
  outside.save = vi.fn(() => {
    const one = { title: 'A video', progress: null } as unknown as OutsideSave
    const done = new Promise<SaveResult>((done) => (finish = done))
    return Object.assign(one, { done: done.then((result) => (one.result = result)) })
  })
  const saved = saves.start(link, undefined)
  const file = '/videos/A video.mp4'
  finish({ saved: [{ title: 'A video', link, file, bytes: 1, notes: [] }] })
  const { id } = await saved
  await vi.waitFor(() => expect(settings.aiSaves[0]?.save.state).toBe('saved'))

  settings.aiSaves = [
    ...settings.aiSaves,
    {
      at: now,
      videoId: 'aqz-KE-bpKQ',
      save: { ...settings.aiSaves[0]!.save, id: '0badc0de', state: 'saving', files: [] },
    },
  ]
  const next = new AiSaves(outside, aiRules, () => now)
  expect(await next.look(id)).toMatchObject({ state: 'saved', files: [file] })
  expect(await next.look('0badc0de')).toMatchObject({
    ...{
      state: 'not saved',
      message: expect.stringContaining('was closed before'),
      problem: 'closed',
    },
  })
  expect(await next.stop(id)).toMatchObject({ state: 'saved' })
  // The user has continued it in the window.
  history = [{ videoId: 'aqz-KE-bpKQ', finishedAt: now + 1000, file }]
  expect(await next.look('0badc0de')).toMatchObject({ state: 'saved', files: [file] })
  now += 24 * HOUR + 1
  await expect(next.look(id)).rejects.toThrow('does not know')
})
