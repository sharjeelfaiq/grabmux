import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createCopyWatch, newCopies } from '../../../src/main/sites/copied-links'

const LINK = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function setUp(text = '') {
  const state = { text, isInFront: false, reads: 0 }
  const told: string[] = []
  const read = () => {
    state.reads++
    return Promise.resolve(state.text)
  }
  const watch = createCopyWatch(
    read,
    () => state.isInFront,
    (link) => told.push(link),
  )
  const copy = async (text: string) => {
    state.text = text
    await vi.advanceTimersByTimeAsync(3000)
  }
  return { state, told, watch, copy }
}

it('answers once for each text that is copied', async () => {
  const state = { text: '' }
  const next = newCopies(() => Promise.resolve(state.text))
  expect(await next()).toBeNull()
  state.text = LINK
  expect(await next()).toBe(LINK)
  expect(await next()).toBeNull()
  state.text = 'other words'
  expect(await next()).toBe('other words')
  state.text = LINK
  expect(await next()).toBe(LINK)
})

it('tells about a video link once, and about nothing else', async () => {
  const { told, watch, copy } = setUp('https://youtu.be/copied_befo')
  watch('notify')
  await vi.advanceTimersByTimeAsync(3000)
  expect(told).toEqual([])
  await copy('https://youtu.be/aqz-KE-bpKQ')
  expect(told).toEqual([LINK])
  await copy('hunter2')
  await copy('https://example.com/video')
  await copy(`${LINK}&t=5s and some words`)
  expect(told).toEqual([LINK])
})

it('says nothing while Grabmux is in front, where the link is filled in', async () => {
  const { state, told, watch, copy } = setUp()
  state.isInFront = true
  watch('notify')
  await copy(LINK)
  state.isInFront = false
  await vi.advanceTimersByTimeAsync(3000)
  expect(told).toEqual([])
})

it.each(['fill', 'off'] as const)('never looks when the setting is %s', async (choice) => {
  const { state, told, watch, copy } = setUp()
  watch(choice)
  await copy(LINK)
  expect(state.reads).toBe(0)
  watch('notify')
  watch('notify')
  watch(choice)
  const before = state.reads
  await copy('https://youtu.be/othervid_01')
  expect(state.reads).toBe(before)
  expect(told).toEqual([])
})
