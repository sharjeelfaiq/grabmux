import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'
import type { Door } from '@shared/backend/send/door'
import { LineError, type Line } from '@shared/backend/send/line'
import { NO_LINK, Problem, PROBLEMS } from '@shared/backend/send/problems'
import type { Network } from '@shared/facts/send/send-address'
import { WAYS } from '@shared/facts/send/ways'
import { nodeLine } from './node-line'
import { closeAll, connectBoth, film, opened, phone } from './phones'
import { device, until } from './two-devices'

// A phone makes a network of its own, and another one joins it. The radio is played here, so this shows what the two
// phones say and when, and nothing about the network itself.

afterEach(async () => {
  Object.assign(WAYS, { fast: true, slow: true })
  await closeAll()
})

const DIRECT = '192.168.49.1'
const HOME = '192.168.0.7'
const NETWORK = { name: 'DIRECT-g7-Kites123', password: 'k'.repeat(16) }

/** A phone that shows a code with its own network. It is found only at the hosts that are in reach of the other one. */
const maker = (hosts: string[] = []) =>
  phone('First', async (open) => Object.assign(await open, { hosts, network: NETWORK }))

type Joined = Awaited<ReturnType<NonNullable<Line['join']>>>
/** A phone with a radio that answers like this. Without the network of the other phone, it reaches only what is near. */
function reader(joins: () => Promise<Joined>, near: string[] = [HOME]) {
  const heard = { wasStillIn: false, called: [] as string[] }
  const radio = { ...heard, joined: [] as Network[], isIn: false, isMute: false }
  const real = nodeLine(device('Second').identity)
  const at = ({ host }: { host: string }) => {
    radio.called.push(host)
    if (host === HOME) radio.wasStillIn ||= radio.isIn
    if (!(host === DIRECT ? radio.isIn : near.includes(host))) throw new LineError(null)
  }
  const line: Partial<Line> = {
    ...real,
    call: async (to, name, text) => {
      at(to)
      return radio.isMute ? new Promise(() => {}) : real.call(to, name, text)
    },
    get: async (to, path, piece) => {
      at(to)
      return real.get(to, path, piece)
    },
    join: async (network, signal) => {
      radio.joined.push(network)
      signal.addEventListener('abort', () => (radio.isIn = false))
      const joined = await joins()
      radio.isIn = !signal.aborted
      return joined
    },
  }
  return { ...phone('Second', undefined, line), radio }
}
const goodRadio = () => reader(() => Promise.resolve({ host: DIRECT, note: 'A note.' }))
const badRadio = (reason: string) => reader(() => Promise.reject(new Problem(reason)))

/** The code is read, and the user says that it was meant. */
async function reads(second: ReturnType<typeof reader>, address: string | null) {
  await second.side.open({ ids: [], address: address! })
  await second.says('connect', true)
}

test('sends a video in the network of the first phone, and the second one leaves it afterwards', async () => {
  const [first, second] = [maker(), goodRadio()]
  await connectBoth(first, second, [first.save(film, 'a.mp4', 'a film')])
  await second.reaches('ask')
  expect(second.radio).toMatchObject({ joined: [NETWORK], isIn: true })
  expect(second.now().note).toBe('A note.')
  await second.says('ask', true)
  await Promise.all([first.reaches('done'), second.reaches('done')])
  expect(second.radio.isIn).toBe(false)
  expect(new Set(second.radio.called)).toEqual(new Set([DIRECT]))
  expect(readFileSync(join(second.saveFolder, 'a.mp4'), 'utf8')).toBe('a film')
  for (const { stored } of [first, second]) {
    for (const secret of Object.values(NETWORK)) expect(stored()).not.toContain(secret)
  }
})

test('joins nothing and says nothing before the yes, also if they know each other', async () => {
  const [first, second] = [maker(), goodRadio()]
  await connectBoth(first, second)
  await Promise.all([first.reaches('done'), second.reaches('done')])
  Object.assign(second.radio, { joined: [], called: [] })
  const { address } = await first.side.open({ ids: [], shows: true })
  await second.side.open({ ids: [], address: address! })
  await new Promise((done) => setTimeout(done, 50))
  expect(second.now()).toMatchObject({ step: 'connect', other: 'phone' })
  expect(second.radio).toMatchObject({ joined: [], called: [] })
  await second.says('connect', false)
  await second.reaches('code')
  expect(second.radio).toMatchObject({ joined: [], called: [] })
  // With a yes they need no digits.
  await reads(second, address)
  await second.reaches('done')
  expect(second.states.filter(({ step }) => step === 'compare')).toHaveLength(1)
})

test.each([NO_LINK.refused, NO_LINK.far])('says why it could not join: %s', async (reason) => {
  const [first, second] = [maker(), badRadio(reason)]
  const { address } = await first.side.open({ ids: [], shows: true })
  await reads(second, address)
  await second.reaches('failed')
  expect(second.now()).toMatchObject({ problem: reason, note: null })
  expect(second.radio.called).toEqual([])
})

test('goes on in the same Wi-Fi if it could not join, and says why', async () => {
  const [first, second] = [maker([HOME]), badRadio(NO_LINK.refused)]
  await connectBoth(first, second)
  await second.reaches('done')
  expect(second.now().note).toBe(NO_LINK.refused)
  expect(new Set(second.radio.called)).toEqual(new Set([HOME]))
})

test('shows the reason of the direct link if nobody answers in the same Wi-Fi either', async () => {
  const [first, second] = [
    maker([HOME]),
    reader(() => Promise.reject(new Problem(NO_LINK.far)), []),
  ]
  const { address } = await first.side.open({ ids: [], shows: true })
  await reads(second, address)
  await second.reaches('failed')
  expect(second.now().problem).toBe(NO_LINK.far)
  expect(second.radio.called).toContain(HOME)
})

test.each([
  ['nobody answers there', '192.168.49.2', ['192.168.49.2', '192.168.49.2']],
  ['the network leads to the internet', '203.0.113.5', []],
])('leaves the network if %s, and goes on in the same Wi-Fi', async (_, host, called) => {
  const [first, second] = [maker([HOME]), reader(() => Promise.resolve({ host, note: null }))]
  await connectBoth(first, second)
  await second.reaches('done')
  expect(second.radio.called.filter((one) => one !== HOME)).toEqual(called)
  expect(second.radio).toMatchObject({ isIn: false, wasStillIn: false })
  expect(second.now().note).toBe(NO_LINK.failed)
})

test('says at once that another phone is there already, and does not try the Wi-Fi', async () => {
  const [first, second, third] = [maker([HOME]), goodRadio(), goodRadio()]
  const { address } = await first.side.open({ ids: [], shows: true })
  await reads(third, address)
  await third.reaches('compare')
  await reads(second, address)
  await second.reaches('failed')
  expect(second.now().problem).toBe(PROBLEMS.busy)
  expect(second.radio.called).not.toContain(HOME)
  await until(() => !second.radio.isIn)
})

test('joins as long as one of the direct links is switched on', async () => {
  WAYS.fast = false
  const [first, second] = [maker([HOME]), goodRadio()]
  await connectBoth(first, second)
  await second.reaches('done')
  expect(second.radio.joined).toEqual([NETWORK])
})

test('takes no direct link if both are switched off', async () => {
  Object.assign(WAYS, { fast: false, slow: false })
  const [first, second] = [maker([HOME]), goodRadio()]
  await connectBoth(first, second)
  await second.reaches('done')
  expect(second.radio.joined).toEqual([])
  expect(second.now().note).toBeNull()
})

test('leaves the network after a no, and when the user closes it', async () => {
  const [first, second] = [maker(), goodRadio()]
  const { address } = await first.side.open({ ids: [], shows: true })
  await reads(second, address)
  await second.says('compare', false)
  await second.reaches('failed')
  // What was said about the connection is over with it.
  expect(second.now()).toMatchObject({ problem: PROBLEMS.notPaired, note: null })
  await until(() => !second.radio.isIn)

  await reads(second, address)
  await second.reaches('compare')
  expect(second.radio.isIn).toBe(true)
  await second.side.close()
  await until(() => !second.radio.isIn)
  // The first phone has heard it before that.
  await first.reaches('code')
})

test('does not stay in the network of a phone that does not hear the last word', async () => {
  const [first, second] = [maker(), goodRadio()]
  const { address } = await first.side.open({ ids: [], shows: true })
  await reads(second, address)
  await second.reaches('compare')
  second.radio.isMute = true
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    await second.side.close()
    expect(second.radio.isIn).toBe(true)
    vi.advanceTimersByTime(3000)
    expect(second.radio.isIn).toBe(false)
  } finally {
    vi.useRealTimers()
  }
})

test.each([
  ['gives up', () => Promise.reject(new Problem(NO_LINK.failed))],
  ['is in it at the same moment', () => Promise.resolve({ host: DIRECT, note: 'A note.' })],
])('ends a try to join when the user closes it, and Android %s', async (_, end) => {
  let signal: AbortSignal | undefined
  const call = vi.fn<Line['call']>(() => Promise.reject(new LineError(null)))
  const second = phone('Second', undefined, {
    call,
    join: (_network, given) => {
      signal = given
      return new Promise((done) => given.addEventListener('abort', () => done(end())))
    },
  })
  const { address } = await maker().side.open({ ids: [], shows: true })
  await second.side.open({ ids: [], address: address! })
  await second.says('connect', true)
  await until(() => signal)
  expect(second.now()).toMatchObject({ step: 'looking', other: 'phone' })
  await second.side.close()
  expect(signal!.aborted).toBe(true)
  await new Promise((done) => setTimeout(done, 50))
  expect(second.now()).toMatchObject({ step: 'closed', note: null })
  expect(call).not.toHaveBeenCalled()
})

test('says why a phone could make no network, and only without a Wi-Fi', async () => {
  const first = phone('First', async (open) => {
    await (await open).close()
    throw new Problem(NO_LINK.off)
  })
  expect(await first.side.open({ ids: [], shows: true })).toMatchObject({
    ...{ step: 'failed', problem: NO_LINK.off, address: null },
  })
  const broken = phone('Broken', async (open): Promise<Door> => {
    await (await open).close()
    throw new Error('Something else')
  })
  expect(await broken.side.open({ ids: [], shows: true })).toMatchObject({
    ...{ step: 'failed', problem: PROBLEMS.notOpen },
  })
  expect(opened).toHaveLength(2)
})
