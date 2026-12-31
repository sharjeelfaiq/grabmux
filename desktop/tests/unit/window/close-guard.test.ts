import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import type { WhenClosed } from '@shared/api'
import {
  answerOf,
  askBeforeClosing,
  closeQuestion,
  type CloseAnswer,
} from '../../../src/main/window/close-guard'

type Doing = Parameters<typeof closeQuestion>[0]

function setUp(doing: boolean | Doing, answer: CloseAnswer = 'exit', choice: WhenClosed = 'ask') {
  const events = new EventEmitter()
  let closed = false
  const close = () => {
    let prevented = false
    events.emit('close', { preventDefault: () => (prevented = true) })
    if (!prevented) closed = true
  }
  const window = { on: events.on.bind(events), close, hide: vi.fn() }
  const isDownloading = doing === true
  const isCopying = doing === 'copying'
  const work = { isDownloading, isCopying, stopEverything: vi.fn(() => Promise.resolve()) }
  const ask = vi.fn(() => Promise.resolve(answer))
  const leave = askBeforeClosing(window as never, work, { whenClosed: () => choice, ask })
  return { close, leave, work, ask, hide: window.hide, isClosed: () => closed }
}
const later = () => new Promise((done) => setTimeout(done, 10))

it('asks once, and stops everything before it closes', async () => {
  const { close, work, ask, isClosed } = setUp(true)
  close()
  close()
  await vi.waitFor(() => expect(isClosed()).toBe(true))
  expect(ask).toHaveBeenCalledOnce()
  expect(work.stopEverything).toHaveBeenCalledOnce()
})

it.each([
  ['hide', 1],
  ['stay', 0],
] as const)(
  'keeps everything going after the answer "%s", and asks again',
  async (answer, times) => {
    const { close, work, ask, hide, isClosed } = setUp(true, answer)
    close()
    await later()
    expect(hide).toHaveBeenCalledTimes(times)
    close()
    await vi.waitFor(() => expect(ask).toHaveBeenCalledTimes(2))
    expect(isClosed()).toBe(false)
    expect(work.stopEverything).not.toHaveBeenCalled()
  },
)

it('does what Settings say without a question', async () => {
  const kept = setUp(true, 'exit', 'hide')
  kept.close()
  await later()
  expect(kept.ask).not.toHaveBeenCalled()
  expect(kept.hide).toHaveBeenCalledOnce()
  const ended = setUp(false, 'stay', 'exit')
  ended.close()
  await vi.waitFor(() => expect(ended.isClosed()).toBe(true))
  expect(ended.ask).not.toHaveBeenCalled()
})

it.each([true, 'copying'] as const)('always asks before running work is lost', async (doing) => {
  const { close, ask, isClosed } = setUp(doing, 'stay', 'exit')
  close()
  await later()
  expect(ask).toHaveBeenCalledOnce()
  expect(isClosed()).toBe(false)
})

it.each(['ask', 'hide'] as const)('ends after Exit, also with "%s" in Settings', async (choice) => {
  const { close, leave, ask, isClosed } = setUp(false, 'stay', choice)
  leave()
  close()
  await vi.waitFor(() => expect(isClosed()).toBe(true))
  expect(ask).not.toHaveBeenCalled()
})

it('forgets the wish to end when the user goes back to a download', async () => {
  const { close, leave, ask, hide } = setUp(true, 'stay', 'hide')
  leave()
  close()
  await later()
  expect(ask).toHaveBeenCalledOnce()
  close()
  await later()
  expect(ask).toHaveBeenCalledOnce()
  expect(hide).toHaveBeenCalledOnce()
})

it('stays open when the question cannot be asked', async () => {
  const { close, ask, isClosed } = setUp(false)
  ask.mockRejectedValueOnce(new Error('no window'))
  close()
  await later()
  expect(isClosed()).toBe(false)
  close()
  await vi.waitFor(() => expect(isClosed()).toBe(true))
})

it('says what happens to a download and to a recording, and knows its buttons', () => {
  expect(closeQuestion('download').detail).toContain('continue it next time')
  expect(closeQuestion('recording').detail).toContain('saves it')
  expect(closeQuestion('copying').detail).toContain('What is copied stays')
  const { buttons, cancelId } = closeQuestion('none')
  expect(buttons.map((_, button) => answerOf(button))).toEqual(['hide', 'exit', 'stay'])
  expect(answerOf(cancelId)).toBe('stay')
})
