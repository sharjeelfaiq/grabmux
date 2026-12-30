import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { downloadNotice, queueNotice } from '@shared/backend/app/notices'
import { createNotifier } from '../../../src/main/app/notifications'
import type { Quiet } from '../../../src/main/app/quiet'
import { APP_ID } from '../../../../shared/src/app-info'
import { FAILURES } from '../../../../shared/src/facts/problems/failures'

const failure = { kind: 'private', log: null } as const
const jobId = 'job'

it('names the video that was saved or not, and is silent after a cancel', () => {
  const clip = { id: 'kites_00001', title: 'Clip' }
  expect(downloadNotice(clip, { type: 'finished', jobId, file: 'x', bytes: 1 })).toEqual({
    title: 'Saved and checked',
    body: 'Clip',
    page: 'download',
    moment: 'A download or a recording was saved',
    video: { id: 'kites_00001', file: 'x' },
  })
  const failed = { type: 'failed', jobId, failure, canResume: false, canMergeAgain: false } as const
  expect(downloadNotice(clip, failed)).toEqual({
    title: FAILURES.private.title,
    body: 'Not saved: Clip',
    page: 'download',
    moment: 'A download was not saved',
    problem: 'private',
    video: { id: 'kites_00001' },
  })
  expect(downloadNotice(clip, { type: 'cancelled', jobId })).toBeUndefined()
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
    problem: 'bot-check',
  })
  expect(queueNotice({ saved: 2, failed: 0, stop })?.body).toBe(`${reason}. 2 videos saved`)
  expect(queueNotice({ saved: 0, failed: 0, stop: null })).toBeUndefined()
})

interface State {
  focused?: boolean
  minimized?: boolean
  closed?: boolean
  mayShow?: boolean
  quiet?: Quiet
}
async function setUp(state: State = {}) {
  const did: string[] = []
  const window = {
    isFocused: () => state.focused ?? false,
    isMinimized: () => state.minimized ?? false,
    restore: () => did.push('restore'),
    show: () => did.push('show'),
    focus: () => did.push('focus'),
    webContents: { send: (event: string, sound: string) => did.push(`${event} ${sound}`) },
  }
  const events = new EventEmitter()
  const show = vi.fn()
  const create = vi.fn(() => ({ on: events.on.bind(events), show }) as never)
  const askQuiet = vi.fn(() => Promise.resolve(state.quiet ?? 'free'))
  const notify = createNotifier(
    () => (state.closed ? undefined : (window as never)),
    create,
    askQuiet,
  )
  const notice = { title: 'Title', body: 'Body', moment: 'The queue stopped' } as const
  const how = { sound: 'needs-you', mayShow: state.mayShow ?? true } as const
  notify(notice, () => did.push('open queue'), how)
  await new Promise(setImmediate)
  const heard = did.splice(0)
  return { state, askQuiet, did, heard, create, show, click: () => events.emit('click') }
}
const SOUND = ['sound:play needs-you']

it('only plays the sound while Grabmux is in front, and nothing when its window is gone', async () => {
  const inFront = await setUp({ focused: true })
  expect(inFront.show).not.toHaveBeenCalled()
  expect(inFront.heard).toEqual(SOUND)
  const closed = await setUp({ closed: true })
  expect(closed.show).not.toHaveBeenCalled()
  expect(closed.heard).toEqual([])
})

it('plays nothing behind other windows for someone who wants no notifications', async () => {
  const behind = await setUp({ mayShow: false })
  expect(behind.show).not.toHaveBeenCalled()
  expect(behind.heard).toEqual([])
  expect(behind.askQuiet).not.toHaveBeenCalled()
  expect((await setUp({ mayShow: false, focused: true })).heard).toEqual(SOUND)
})

it('is quiet when Windows says so, and leaves the sound to Windows when it says nothing', async () => {
  const quiet = await setUp({ quiet: 'quiet' })
  expect(quiet.create).toHaveBeenCalledWith({ title: 'Title', body: 'Body', silent: true })
  expect(quiet.heard).toEqual([])
  const unknown = await setUp({ quiet: 'unknown' })
  expect(unknown.create).toHaveBeenCalledWith({ title: 'Title', body: 'Body', silent: false })
  expect(unknown.heard).toEqual([])
  for (const quiet of ['quiet', 'unknown'] as const) {
    expect((await setUp({ quiet, focused: true })).heard).toEqual([])
  }
})

it('brings Grabmux to the front and opens the page after a click', async () => {
  const behind = await setUp()
  expect(behind.show).toHaveBeenCalledOnce()
  // Otherwise Windows would play its own sound too.
  expect(behind.create).toHaveBeenCalledWith({ title: 'Title', body: 'Body', silent: true })
  expect(behind.heard).toEqual(SOUND)
  expect(behind.did).toEqual([])
  behind.click()
  expect(behind.did).toEqual(['show', 'focus', 'open queue'])

  const minimized = await setUp({ minimized: true })
  minimized.click()
  expect(minimized.did).toEqual(['restore', 'show', 'focus', 'open queue'])
})

it('ignores a click after the window was closed', async () => {
  const { state, did, click } = await setUp()
  state.closed = true
  click()
  expect(did).toEqual([])
})

it('uses the name that the installer gives the Start menu entry', () => {
  const config = readFileSync(join(import.meta.dirname, '../../../electron-builder.yml'), 'utf8')
  expect(config).toContain(`appId: ${APP_ID}\n`)
})
