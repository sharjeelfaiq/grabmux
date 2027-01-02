import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'
import * as saving from '@platform/saving'
import { answersOf, type Asked } from '@shared/backend/send/door-answers'
import { ListeningSide } from '@shared/backend/send/listening-side'
import { video } from './stranger'
import { device, sha, until } from './two-devices'

// Work that ends only after the user has closed sending, or has opened it again.

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const gate = () => {
  let open!: () => void
  const passed = new Promise<void>((done) => (open = done))
  return { open, passed }
}
const GUEST = 'c'.repeat(64)
afterEach(() => vi.restoreAllMocks())

/** A PC that knows its guest already. There is no network between them. */
function start(closes = () => Promise.resolve()) {
  const pc = device('PC')
  const doors: string[] = []
  const side = new ListeningSide(pc.options, () => {
    doors.push('opened')
    const close = () => closes().then(() => void doors.push('closed'))
    return Promise.resolve({ hosts: ['192.168.0.1'], port: 47_653, pin: 'a'.repeat(64), close })
  })
  pc.options.devices.use({ id: GUEST, name: 'Phone' })
  const hello = () =>
    side.call(GUEST, 'hello', { version: 1, name: 'Phone', isKnown: true, kind: 'phone' })
  const offer = (...names: string[]) =>
    side.call(GUEST, 'offer', { items: names.map((name) => ({ ...video(name, 5), title: name })) })
  return { ...pc, side, doors, hello, offer }
}

test('opens the next door only when the last one is closed, also if it closed by itself', async () => {
  vi.useFakeTimers({ toFake: ['setInterval'] })
  const { side, doors, hello, offer } = start(() => wait(50).then(() => undefined))
  await side.open({ ids: [] })
  await hello()
  await offer()
  await side.call(GUEST, 'end', {})
  expect(side.state.step).toBe('done')
  vi.advanceTimersByTime(6000)
  vi.useRealTimers()
  await side.open({ ids: [] })
  expect(doors).toEqual(['opened', 'closed', 'opened'])
  await side.close()
})

test('says nothing about a file that is saved only after it was opened again', async () => {
  const { side, states, saveFolder, hello, offer, options } = start()
  const { moveWithoutOverwriting } = saving
  const moved = gate()
  let isThere = false
  vi.spyOn(saving, 'moveWithoutOverwriting').mockImplementation(async (...all) => {
    const file = await moveWithoutOverwriting(...all)
    isThere = true
    await moved.passed
    return file
  })
  await side.open({ ids: [] })
  await hello()
  await offer('a.mp4')
  await until(() => side.state.step === 'ask')
  side.answer(true)
  await until(() => side.state.step === 'wait')
  writeFileSync(join(saveFolder, '.grabmux-received', '0-0'), 'five!')
  const finished = side.call(GUEST, 'finish', { item: 0, sums: [sha(Buffer.from('five!'))] })
  await until(() => isThere)
  await side.close()
  const before = states.length
  moved.open()
  await finished
  expect(options.history.list()).toHaveLength(1)
  expect(states.slice(before)).toEqual([])
})

test('does not call a full drive a problem after it was closed', async () => {
  const { side, hello, offer } = start()
  await side.open({ ids: [] })
  await hello()
  await offer('a.mp4')
  await until(() => side.state.step === 'ask')
  side.answer(true)
  await until(() => side.state.step === 'wait')
  const written = gate()
  const takes = vi.fn(async () => {
    await written.passed
    throw Object.assign(new Error('full'), { code: 'ENOSPC' })
  })
  const reply = vi.fn(() => Promise.resolve())
  const answered = answersOf(side)({
    ...{ device: GUEST, connection: 1, method: 'PUT', url: '/file/0/0?from=0', length: 5 },
    ...{ take: takes, reply },
  } as unknown as Asked)
  await until(() => takes.mock.calls.length === 1)
  await side.close()
  written.open()
  await answered
  expect(reply).toHaveBeenCalledWith(507)
  expect(side.state.step).toBe('closed')
})

test('takes what the user has said yes to, also if an older offer was still being looked at', async () => {
  const { side, hello, offer } = start()
  const looked = gate()
  const { freeBytesFor } = saving
  const looks = vi.spyOn(saving, 'freeBytesFor').mockImplementationOnce(async (folder) => {
    await looked.passed
    return freeBytesFor(folder)
  })
  await side.open({ ids: [] })
  await hello()
  await offer('old.mp4')
  await until(() => looks.mock.calls.length === 1)
  await hello()
  await offer('new.mp4')
  await wait(50)
  looked.open()
  await wait(50)
  await until(() => side.state.step === 'ask')
  expect(side.state.coming).toMatchObject([{ title: 'new.mp4' }])
  side.answer(true)
  await wait(10)
  expect(await side.call(GUEST, 'wanted', {})).toEqual({ state: 'yes' })
  await side.close()
})
