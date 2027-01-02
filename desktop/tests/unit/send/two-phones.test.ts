import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { connect } from 'node:net'
import { join } from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'
import * as saving from '@platform/saving'
import * as system from '@platform/system'
import type { SendState } from '@shared/api'
import type { Door } from '@shared/backend/send/door'
import { NO_NETWORK } from '@shared/backend/send/problems'
import { targetIn } from '@shared/facts/send/send-address'
import { HERE } from './node-line'
import { closeAll, connectBoth, film, opened, phone, song } from './phones'
import { device, pcOf, until } from './two-devices'

// Two equal devices. Each can show a code and read the one of the other.

afterEach(closeAll)

const accepts = (address: string) =>
  new Promise<boolean>((done) => {
    const socket = connect(targetIn(address)!.port, HERE, () => {
      socket.destroy()
      done(true)
    })
    socket.on('error', () => done(false))
  })

test('sends a video to the phone that has read the code', async () => {
  const [first, second] = [phone('First'), phone('Second')]
  const content = randomBytes(2_000_000)
  await connectBoth(first, second, [first.save(film, 'a.mp4', content)])
  await second.reaches('ask')
  expect(second.now()).toMatchObject({ device: 'First', other: 'phone' })
  expect(second.now().room).toBeGreaterThan(0)
  await second.says('ask', true)
  await Promise.all([first.reaches('done'), second.reaches('done')])
  expect(first.now()).toMatchObject({ device: 'Second', other: 'phone', sent: 1, received: 0 })
  expect(readFileSync(join(second.saveFolder, 'a.mp4')).equals(content)).toBe(true)
  // They know each other now, but neither looks for the other one later.
  for (const { options } of [first, second]) {
    expect(options.devices.list()).toHaveLength(1)
    expect(options.devices.addresses()).toEqual([])
  }
})

test('gets a video from the phone that has read the code', async () => {
  const [first, second] = [phone('First'), phone('Second')]
  await connectBoth(first, second, [], [second.save(song, 'b.mp4', 'a song')])
  await first.reaches('ask')
  expect(first.now().room).toBeGreaterThan(0)
  await first.says('ask', true)
  await Promise.all([first.reaches('done'), second.reaches('done')])
  expect(readFileSync(join(first.saveFolder, 'b.mp4'), 'utf8')).toBe('a song')
})

test('sends both ways, also when both show a code and one reads the other', async () => {
  const [first, second] = [phone('First'), phone('Second')]
  const [ids, back] = [[first.save(film, 'a.mp4', 'a')], [second.save(song, 'b.mp4', 'b')]]
  const { address } = await second.side.open({ ids: back, shows: true })
  expect(await accepts(address!)).toBe(true)
  await connectBoth(first, second, ids, back)
  // Its own code is over.
  expect(await accepts(address!)).toBe(false)
  await Promise.all([first.says('ask', true), second.says('ask', true)])
  await Promise.all([first.reaches('done'), second.reaches('done')])
  for (const { saveFolder } of [first, second]) {
    expect(['a.mp4', 'b.mp4'].filter((name) => existsSync(join(saveFolder, name)))).toHaveLength(2)
  }
})

test.each(['shows', 'reads'])(
  'goes on when a link opens the phone that %s the code',
  async (who) => {
    const [first, second] = [phone('First'), phone('Second')]
    const content = randomBytes(3_000_000)
    const link = `grabmux://connect/192.168.1.66/47653/${'e'.repeat(64)}`
    await connectBoth(first, second, [first.save(film, 'a.mp4', content)])
    const { side, states, now, options } = who === 'shows' ? first : second
    const { changed } = options
    let answer: Promise<SendState> | undefined
    options.changed = (state) => {
      changed(state)
      if (state.step === 'moving') answer ??= side.open({ ids: [], address: link })
    }
    await second.says('ask', true)
    await Promise.all([first.reaches('done'), second.reaches('done')])
    expect(await answer).toMatchObject({ step: 'moving' })
    expect(states.some(({ device }) => device === '192.168.1.66')).toBe(false)
    expect(now()).toMatchObject({ step: 'done' })
    expect(readFileSync(join(second.saveFolder, 'a.mp4')).equals(content)).toBe(true)
  },
)

test('looks for a paired PC without a code, and then shows one to a phone', async () => {
  const pc = device('PC')
  const there = pcOf(pc)
  const mine = phone('Mine')
  opened.push(there)
  await mine.side.open({ ids: [], address: (await there.open({ ids: [] })).address! })
  expect(mine.now()).toMatchObject({ step: 'connect', other: null })
  await mine.says('connect', true)
  await until(() => there.state.step === 'compare')
  there.answer(true)
  await mine.says('compare', true)
  await mine.reaches('done')
  expect(mine.now().other).toBe('pc')
  expect(mine.options.devices.addresses()).toHaveLength(1)
  expect(await mine.side.open({ ids: [], shows: false })).toMatchObject({ address: null })
  await mine.reaches('code')
  expect(mine.now()).toMatchObject({ address: null, other: 'pc' })
  expect(await mine.side.open({ ids: [], shows: true })).toMatchObject({ step: 'code' })
  expect(mine.now().address).toContain('/connect#')
  expect(await mine.side.forget(mine.side.devices.list()[0]!.id)).toEqual([])
  expect(mine.now().step).toBe('closed')
})

test('takes an answer only for the question on the screen, also on the other side', async () => {
  const [first, second] = [phone('First'), phone('Second')]
  const link = `grabmux://connect/192.168.1.66/47653/${'e'.repeat(64)}`
  await first.side.open({ ids: [], address: link })
  const old = first.now().question
  const { address } = await first.side.open({ ids: [], shows: true })
  await second.side.open({ ids: [], address: address! })
  await second.says('connect', true)
  await Promise.all([first.reaches('compare'), second.reaches('compare')])
  first.side.answer(true, old)
  second.side.answer(true, second.now().question)
  await second.reaches('wait')
  await new Promise((done) => setTimeout(done, 50))
  expect(first.now().step).toBe('compare')
  expect(first.options.devices.list()).toEqual([])
})

test('asks nothing any more after it was closed', async () => {
  const [first, second] = [phone('First'), phone('Second')]
  let free!: (bytes: number) => void
  const looks = vi
    .spyOn(saving, 'freeBytesFor')
    .mockReturnValue(new Promise((done) => (free = done)))
  await connectBoth(first, second, [first.save(film, 'a.mp4', 'a')])
  await until(() => looks.mock.calls.length === 1)
  const closed = second.side.close()
  free(1000)
  await closed
  await new Promise((done) => setTimeout(done, 50))
  expect(second.now().step).toBe('closed')
  expect(existsSync(join(second.saveFolder, '.grabmux-received'))).toBe(false)
})

test('shows no digits any more after it was closed', async () => {
  const [first, second] = [phone('First'), phone('Second')]
  const { sha256 } = system
  let goOn!: () => void
  const waits = new Promise<void>((done) => (goOn = done))
  let asked = 0
  vi.spyOn(system, 'sha256').mockImplementation(async (text) => {
    if (text.startsWith('grabmux pair')) {
      asked++
      await waits
    }
    return sha256(text)
  })
  const { address } = await first.side.open({ ids: [], shows: true })
  await second.side.open({ ids: [], address: address! })
  await second.says('connect', true)
  await until(() => asked > 0)
  await Promise.all([first.side.close(), second.side.close()])
  goOn()
  await new Promise((done) => setTimeout(done, 100))
  expect([first.now().step, second.now().step]).toEqual(['closed', 'closed'])
})

/** Making a network of its own can take a phone that long, or even longer. */
const SLOW_MS = 1500
const slowly = (opened: { door?: Door }) => async (open: Promise<Door>) => {
  await new Promise((done) => setTimeout(done, SLOW_MS))
  return (opened.door = await open)
}

test('is closed at once while the code is still being made, and nothing listens then', async () => {
  const opened: { door?: Door } = {}
  const first = phone('First', slowly(opened))
  const opening = first.side.open({ ids: [], shows: true })
  await first.reaches('making')
  const before = Date.now()
  await first.side.close()
  await opening
  expect(Date.now() - before).toBeLessThan(1000)
  expect(first.now().step).toBe('closed')
  await until(() => opened.door)
  await new Promise((done) => setTimeout(done, 100))
  expect(await accepts(`grabmux://connect/10.0.0.1/${opened.door!.port}/${'e'.repeat(64)}`)).toBe(
    false,
  )
  expect(first.now().step).toBe('closed')
  expect(first.states.map(({ step }) => step)).not.toContain('code')
})

test('opens only what was wanted last', async () => {
  const opened: { door?: Door } = {}
  const first = phone('First', slowly(opened))
  const link = `grabmux://connect/192.168.1.66/47653/${'e'.repeat(64)}`
  const all = [
    first.side.open({ ids: [], shows: true }),
    first.side.open({ ids: [], shows: false }),
    first.side.open({ ids: [], shows: true }),
  ]
  await first.reaches('making')
  const { step } = await first.side.open({ ids: [], address: link })
  expect(step).toBe('connect')
  await Promise.all(all)
  await until(() => opened.door)
  await new Promise((done) => setTimeout(done, 100))
  expect(first.now()).toMatchObject({ step: 'connect', device: '192.168.1.66' })
})

test('shows a code without a home network only if it has a network of its own', async () => {
  const network = { name: 'DIRECT-g7-Kites123', password: 'k'.repeat(16) }
  const note = 'Only 2.4 GHz works here, so this takes longer.'
  const alone = phone('Alone', async (open) => Object.assign(await open, { hosts: [] }))
  expect(await alone.side.open({ ids: [], shows: true })).toMatchObject({
    ...{ step: 'failed', problem: NO_NETWORK.phone, address: null },
  })
  const first = phone('First', async (open) =>
    Object.assign(await open, { hosts: [], network, note }),
  )
  const { address } = await first.side.open({ ids: [], shows: true })
  expect(first.now()).toMatchObject({ step: 'code', note })
  expect(targetIn(address!)).toMatchObject({ hosts: [], network })
  // Whoever reads it is asked without an address, because there is none yet.
  const second = phone('Second')
  await second.side.open({ ids: [], address: address! })
  expect(second.now()).toMatchObject({ step: 'connect', device: null, other: 'phone' })
})
