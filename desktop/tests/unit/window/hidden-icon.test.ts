import { expect, it, vi } from 'vitest'
import type { QueueState } from '@shared/api'
import { iconText, mayStart } from '../../../src/main/window/icon-text'
import { HIDDEN_NOTICE, hideWhenMinimised } from '../../../src/main/window/stay-hidden'

const queueOf = (isRunning: boolean, ...states: string[]) =>
  ({ isRunning, items: states.map((state, id) => ({ id, state })) }) as unknown as QueueState

it('says what is being saved, how far it is and what waits', () => {
  expect(iconText({ title: undefined, percent: null, queue: undefined })).toBe('Grabmux')
  expect(iconText({ title: 'Kites', percent: 45.9, queue: undefined })).toBe('Grabmux\n45%: Kites')
  const queue = queueOf(true, 'done', 'running', 'waiting', 'waiting')
  expect(iconText({ title: 'Kites', percent: null, queue })).toBe(
    'Grabmux\nSaving: Kites\nWaiting: 2 videos',
  )
})

it('stays below the length that Windows shows', () => {
  const queue = queueOf(true, ...Array.from({ length: 1000 }, () => 'waiting'))
  const text = iconText({ title: 'Kites '.repeat(60), percent: 100, queue })
  expect(text.length).toBeLessThan(128)
  expect(text).toContain('Waiting: 1000 videos')
})

it('offers to start only what waits', () => {
  expect(mayStart(undefined)).toBe(false)
  expect(mayStart(queueOf(false, 'done', 'failed'))).toBe(false)
  expect(mayStart(queueOf(true, 'waiting'))).toBe(false)
  expect(mayStart(queueOf(false, 'waiting'))).toBe(true)
})

it('hides a minimised window, and says only the first time where it is', () => {
  let minimise = () => undefined as void
  const window = { on: (_: string, act: () => void) => (minimise = act), hide: vi.fn() }
  const saved = { hiddenNoticeRead: false }
  const settings = { get: () => saved, set: (change: object) => Object.assign(saved, change) }
  const notify = vi.fn()
  hideWhenMinimised(window as never, settings as never, notify)
  minimise()
  minimise()
  expect(window.hide).toHaveBeenCalledTimes(2)
  expect(notify).toHaveBeenCalledOnce()
  expect(notify.mock.calls[0]![0]).toBe(HIDDEN_NOTICE)
})
