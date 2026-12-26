import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { downloadNotice, queueNotice } from '@shared/backend/notices'
import { createNotifier } from '../../src/main/notifications'
import { APP_ID } from '../../../shared/src/app-info'
import { FAILURES } from '../../../shared/src/failures'

const failure = { kind: 'private', log: null } as const
const jobId = 'job'

it('names the video that was saved or not, and is silent after a cancel', () => {
  expect(downloadNotice('Clip', { type: 'finished', jobId, file: 'x', bytes: 1 })).toEqual({
    title: 'Saved and checked',
    body: 'Clip',
    page: 'download',
    moment: 'A download or a recording was saved',
  })
  const failed = { type: 'failed', jobId, failure, canResume: false, canMergeAgain: false } as const
  expect(downloadNotice('Clip', failed)).toEqual({
    title: FAILURES.private.title,
    body: 'Not saved: Clip',
    page: 'download',
    moment: 'A download was not saved',
  })
  expect(downloadNotice('Clip', { type: 'cancelled', jobId })).toBeUndefined()
})

it.each([
  [1, 0, '1 video saved'],
  [3, 0, '3 videos saved'],
  [2, 1, '2 videos saved, 1 not saved'],
  [0, 2, '2 not saved'],
])('sums up a queue with %i saved and %i failed', (saved, failed, body) => {
  const moment =
    failed > 0 ? 'The queue ended, and some were not saved' : 'The whole queue was saved'
  const notice = { title: 'The queue has ended', body, page: 'queue', moment }
  expect(queueNotice({ saved, failed, stop: null })).toEqual(notice)
})

it('says why the queue stopped, and nothing about an empty one', () => {
  const stop = { failure: { kind: 'bot-check', log: null } as const, message: '' }
  const reason = FAILURES['bot-check'].title
  expect(queueNotice({ saved: 0, failed: 0, stop })).toMatchObject({
    title: 'The queue stopped',
    body: reason,
  })
  expect(queueNotice({ saved: 2, failed: 0, stop })?.body).toBe(`${reason}. 2 videos saved`)
  expect(queueNotice({ saved: 0, failed: 0, stop: null })).toBeUndefined()
})

function setUp(state: { focused?: boolean; minimized?: boolean; closed?: boolean } = {}) {
  const did: string[] = []
  const window = {
    isFocused: () => state.focused ?? false,
    isMinimized: () => state.minimized ?? false,
    restore: () => did.push('restore'),
    show: () => did.push('show'),
    focus: () => did.push('focus'),
  }
  const events = new EventEmitter()
  const show = vi.fn()
  const notify = createNotifier(
    () => (state.closed ? undefined : (window as never)),
    () => ({ on: events.on.bind(events), show }) as never,
  )
  notify({ title: 'Title', body: 'Body', moment: 'The queue stopped' }, () =>
    did.push('open queue'),
  )
  return { state, did, show, click: () => events.emit('click') }
}

it('shows nothing while Grabmux is in front, or when its window is gone', () => {
  expect(setUp({ focused: true }).show).not.toHaveBeenCalled()
  expect(setUp({ closed: true }).show).not.toHaveBeenCalled()
})

it('brings Grabmux to the front and opens the page after a click', () => {
  const behind = setUp()
  expect(behind.show).toHaveBeenCalledOnce()
  expect(behind.did).toEqual([])
  behind.click()
  expect(behind.did).toEqual(['show', 'focus', 'open queue'])

  const minimized = setUp({ minimized: true })
  minimized.click()
  expect(minimized.did).toEqual(['restore', 'show', 'focus', 'open queue'])
})

it('ignores a click after the window was closed', () => {
  const { state, did, click } = setUp()
  state.closed = true
  click()
  expect(did).toEqual([])
})

it('uses the name that the installer gives the Start menu entry', () => {
  const config = readFileSync(join(import.meta.dirname, '../../electron-builder.yml'), 'utf8')
  expect(config).toContain(`appId: ${APP_ID}\n`)
})
