import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { AppState } from 'react-native'
import { DeviceStore } from '@shared/backend/database/devices'
import { LineError, type Line } from '@shared/backend/send/line'
import { ListeningSide } from '@shared/backend/send/listening-side'
import { NO_LINK, Problem, PROBLEMS } from '@shared/backend/send/problems'
import { targetIn } from '@shared/facts/send/send-address'
import { direct, refuseAll } from '../../native/direct'
import { door, lineOf } from '../../native/door'
import engine, { phone } from '../../native/engine'
import native, { network } from '../../native/sending'
import { OTHER, start, until, wait } from './devices'

// The network of a phone ends in the middle, or somebody is gone. The radio is played, so nothing here says that a
// direct link comes back.

const DIRECT = '192.168.49.1'
const MOVED = '192.168.49.23'
const HOME = '192.168.0.7'

beforeEach(() => {
  refuseAll()
  direct.no = { fast: null, slow: null, join: null }
})
afterEach(async () => {
  jest.restoreAllMocks()
  Object.assign(direct, { host: DIRECT })
  Object.assign(door, { hosts: [HOME], closed: [] })
  await network.pc?.close()
  Object.assign(network, { pc: null, direct: null })
})

/** Lets so much time pass at once. The timers do not notice it, as on a phone that was put away. */
function later(ms: number) {
  const now = Date.now() + ms
  jest.spyOn(Date, 'now').mockImplementation(() => now)
}

/** The other phone is in the network as long as this one has it. */
const joins: NonNullable<Line['join']> = async ({ name }) => {
  if (direct.group?.name !== name) throw new Problem(NO_LINK.far)
  return { host: direct.host, note: null }
}

it('makes the same network again when Android has ended it, and the other phone goes on', async () => {
  door.hosts = []
  const { get } = lineOf(OTHER)
  let shown: string | null | undefined
  const { mine, theirs, here, there, now, states, pair } = await start('break-middle', {
    join: joins,
    get: async (to, path, piece) => {
      await get(to, path, piece)
      if (shown !== undefined) return
      // The first half has arrived.
      writeFileSync(piece.file, readFileSync(piece.file).subarray(0, 5))
      shown = now().address
      direct.host = MOVED
      direct.lose()
      throw new LineError(null)
    },
  })
  await here.open({ ids: [mine.id], shows: true })
  const { name, password } = targetIn(now().address!)!.network!
  await pair([])
  await until(() => there.state.step === 'ask')
  there.answer(true)
  await until(() => now().step === 'done' && there.state.step === 'done')
  expect(direct.asked).toEqual(['fast', 'fast'])
  expect(direct.group!.name).toBe(name)
  expect(direct.passwords).toEqual([password, password])
  expect(door).toMatchObject({ places: [MOVED], port: 47_653 })
  expect(states.map(({ problem }) => problem)).toContain(NO_LINK.away)
  expect(states.filter(({ step }) => step === 'making')).toHaveLength(1)
  expect(readFileSync(phone.pathOf(theirs.history.list()[0]!.file.split('#')[0]!), 'utf8')).toBe(
    'a video of break-middle',
  )
  await here.close()
  expect(direct.group).toBeNull()
}, 20_000)

it('says nothing more of the break once the other phone speaks again', async () => {
  const { get } = lineOf(OTHER)
  const { mine, here, there, now, states, pair } = await start('break-silent', {
    join: joins,
    get: async (to, path, piece) => {
      await get(to, path, piece)
      // The whole file has arrived, so no more pieces come.
      direct.lose()
    },
  })
  await here.open({ ids: [mine.id], shows: true })
  await pair([])
  await until(() => there.state.step === 'ask')
  there.answer(true)
  await until(() => now().step === 'done')
  const texts = states.map(({ problem }) => problem)
  expect(texts).toContain(NO_LINK.away)
  // Before the last words of the other phone, like that it has saved the video.
  expect(states.find(({ sent }) => sent === 1)!.problem).toBeNull()
  await here.close()
})

it('makes the network again also if it ends before the app has heard that the door is there', async () => {
  const { here, now } = await start('break-twice')
  await here.open({ ids: [], shows: true })
  const { moveDoor } = native
  const move = jest.spyOn(native, 'moveDoor').mockImplementationOnce(async (from, to) => {
    await moveDoor(from, to)
    direct.host = '192.168.49.55'
    direct.lose()
    await wait(20)
  })
  direct.host = MOVED
  direct.lose()
  await until(() => direct.asked.length === 3)
  await until(() => door.places.includes('192.168.49.55'))
  expect(move).toHaveBeenCalledTimes(2)
  expect(door.places).toEqual(['192.168.49.55', HOME])
  expect(now().step).toBe('code')
  await here.close()
  expect(direct.group).toBeNull()
})

it('keeps its door open for the paired phone while the network comes back', async () => {
  const { mine, here, there, now, pair } = await start('break-kept', { join: joins })
  await here.open({ ids: [mine.id], shows: true })
  await pair([])
  await until(() => there.state.step === 'ask')
  direct.host = MOVED
  direct.lose()
  await until(() => door.places.includes(MOVED))
  // The place in the Wi-Fi stays as it was.
  expect(door).toMatchObject({ places: [MOVED, HOME], isKept: true })
  expect(now().step).toBe('wait')
  await here.close()
})

it('has a new code if the network does not come back, or says why there is none', async () => {
  const { here, now } = await start('break-over')
  await here.open({ ids: [], shows: true })
  const { address } = now()
  direct.no.fast = 'OFF'
  direct.lose()
  await wait(50)
  expect(now().address).toBe(address)
  later(91_000)
  await until(() => now().step === 'code' && now().address !== address)
  expect(now().note).toBe(NO_LINK.off)
  expect(targetIn(now().address!)).toMatchObject({ hosts: [HOME] })
  expect(targetIn(now().address!)!.network).toBeUndefined()

  jest.restoreAllMocks()
  direct.no.fast = null
  await here.open({ ids: [], shows: true })
  Object.assign(door, { hosts: [] })
  direct.no.fast = 'OFF'
  direct.lose()
  await wait(50)
  later(91_000)
  await until(() => now().step === 'failed')
  expect(now().problem).toBe(NO_LINK.off)
  expect(door.port).toBeNull()
})

it('leaves its network while it is put away, and has a new code only when the user is back', async () => {
  const { here, now } = await start('break-away-over')
  await here.open({ ids: [], shows: true })
  const { address } = now()
  const { currentState } = AppState
  AppState.currentState = 'background'
  direct.no.fast = 'AWAY'
  direct.lose()
  await wait(50)
  const closed = () => direct.asked.filter((one) => one === 'close').length
  const before = closed()
  later(91_000)
  await until(() => closed() > before)
  await wait(50)
  expect(now()).toMatchObject({ step: 'code', address })
  AppState.currentState = currentState
  direct.no.fast = null
  door.comeBack()
  await until(() => now().step === 'code' && now().address !== address)
  await here.close()
})

it('stops making the network again when the user closes it', async () => {
  const { here, now } = await start('break-closed')
  await here.open({ ids: [], shows: true })
  direct.no.fast = 'OFF'
  direct.lose()
  await wait(50)
  await here.close()
  direct.no.fast = null
  await wait(50)
  expect(direct.group).toBeNull()
  expect(door.port).toBeNull()
  expect(now().step).toBe('closed')
})

it('listens no longer for a paired phone that has gone while the user is in another app', async () => {
  const { mine, here, there, now, pair } = await start('break-away', { join: joins })
  await here.open({ ids: [mine.id], shows: true })
  await pair([])
  await until(() => there.state.step === 'ask')
  await there.close()
  door.stayAway()
  expect(door.isKept).toBe(false)

  await here.open({ ids: [mine.id], shows: true })
  await there.open({ ids: [], address: now().address! })
  there.answer(true)
  await until(() => there.state.step === 'ask')
  // Out of reach, without a last word.
  door.places = []
  later(60_000)
  door.stayAway()
  expect(door.isKept).toBe(true)
  later(31_000)
  door.stayAway()
  expect(now()).toMatchObject({ step: 'failed', problem: PROBLEMS.gone })
  expect(door.isKept).toBe(false)
  jest.restoreAllMocks()
  await here.close()
})

it('goes on in the Wi-Fi if it cannot listen in its own network', async () => {
  door.closed = [DIRECT]
  const { here, now } = await start('break-place')
  await here.open({ ids: [], shows: true })
  expect(now()).toMatchObject({ step: 'code', note: NO_LINK.failed })
  expect(targetIn(now().address!)).toEqual({ hosts: [HOME], port: 47_653, pin: 'c'.repeat(64) })
  expect(door.places).toEqual([HOME])
  expect(direct.group).toBeNull()
  door.hosts = []
  await here.open({ ids: [], shows: true })
  expect(now()).toMatchObject({ step: 'failed', problem: NO_LINK.failed })
  expect(direct.group).toBeNull()
})

it('joins the network of the other phone again, at its new address', async () => {
  const { theirs } = await start('break-join-there')
  const other = { name: 'DIRECT-g7-Kites123', password: 'k'.repeat(16) }
  network.pc = new ListeningSide(
    {
      ...theirs,
      ...{ devices: new DeviceStore(theirs.database), ownFolders: [], name: 'Other phone' },
      ...{ kind: 'phone', sumOf: native.sum },
      ...{ keepAwake: () => undefined, changed: () => undefined },
    },
    () =>
      Promise.resolve({
        ...{ hosts: [], port: 47_653, pin: 'b'.repeat(64), network: other },
        close: async () => undefined,
      }),
  )
  const { address } = await network.pc.open({ ids: [theirs.id] })
  network.direct = DIRECT
  const { mine, here, now } = await start('break-join')
  await here.open({ ids: [], address: address! })
  here.answer(true)
  await until(() => now().step === 'compare' && network.pc!.state.step === 'compare')
  network.direct = direct.host = MOVED
  here.answer(true)
  network.pc.answer(true)
  await until(() => now().step === 'ask')
  here.answer(true)
  await until(() => now().step === 'done')
  expect(direct.asked.filter((one) => one === 'join')).toHaveLength(2)
  expect(mine.history.list()).toHaveLength(2)
  await until(() => direct.group === null)
}, 20_000)

it('removes what a crash has left behind when the app starts', async () => {
  const old = join(engine.folders().work, '.grabmux-received')
  mkdirSync(old, { recursive: true })
  writeFileSync(join(old, '0-0'), 'half')
  await start('break-crash')
  await until(() => !existsSync(old))
})
