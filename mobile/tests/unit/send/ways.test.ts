import { DeviceStore } from '@shared/backend/database/devices'
import { ListeningSide } from '@shared/backend/send/listening-side'
import { LINK_NOTES, NO_LINK, NO_NETWORK } from '@shared/backend/send/problems'
import { targetIn } from '@shared/facts/send/send-address'
import { WAYS } from '@shared/facts/send/ways'
import { Platform } from 'react-native'
import { direct, refuseAll } from '../../native/direct'
import { door } from '../../native/door'
import native, { network } from '../../native/sending'
import { start, until, wait } from './devices'

// Which way a phone takes to another one, and what the user reads about it. The radio is played, so nothing here says
// that a direct link works.

const DIRECT = '192.168.49.1'
const PIN = 'b'.repeat(64)
const HOME = '192.168.0.7'

beforeEach(() => {
  refuseAll()
  direct.no = { fast: null, slow: null, join: null }
})
afterEach(async () => {
  Object.assign(WAYS, { fast: true, slow: true, sameWifi: true })
  Object.assign(door, { hosts: [HOME] })
  await network.pc?.close()
  Object.assign(network, { pc: null, host: '192.168.0.1', direct: null })
})

/** Shows a code, and says what is in it. */
async function shown(name: string) {
  const { here, now, states } = await start(name)
  await here.open({ ids: [], shows: true })
  const { step, address, note, problem } = now()
  const target = address ? targetIn(address)! : undefined
  return { here, now, states, step, note, problem, target, places: door.places }
}

it('makes a fast network, and listens there and in the Wi-Fi', async () => {
  const { here, target, note, places } = await shown('ways-fast')
  expect(direct.asked).toEqual(['fast'])
  expect(target).toMatchObject({
    hosts: [HOME],
    port: 47_653,
    network: { name: direct.group!.name },
  })
  expect(target!.network!.password).toBe(direct.passwords[0])
  // Whoever joins learns the address there from Android.
  expect(places).toEqual([DIRECT, HOME])
  expect(note).toBeNull()
  await here.close()
  expect(direct.group).toBeNull()
  expect(door.port).toBeNull()
  // The next code has other ones.
  await here.open({ ids: [], shows: true })
  expect(new Set(direct.passwords).size).toBe(2)
  await here.close()
})

it('makes a slow network if there is no fast one, and says so', async () => {
  direct.no.fast = 'FAILED'
  const { here, target, note } = await shown('ways-slow')
  expect(direct.asked).toEqual(['fast', 'slow'])
  expect(target!.network).toBeDefined()
  expect(note).toBe(LINK_NOTES.slow)
  await here.close()
  expect(direct.group).toBeNull()
})

it('says that another Wi-Fi can make it slower', async () => {
  direct.otherFrequency = 2412
  const { here, note } = await shown('ways-other')
  expect(note).toBe(LINK_NOTES.shared)
  await here.close()
})

it.each([
  ['REFUSED', 33, NO_LINK.refused],
  ['REFUSED', 32, NO_LINK.refusedBefore],
  ['OFF', 33, NO_LINK.off],
  ['MISSING', 33, NO_LINK.missing],
  ['BUSY', 33, NO_LINK.busy],
])(
  'goes on in the same Wi-Fi after %s on Android %i, and says why',
  async (reason, version, text) => {
    const before = Object.getOwnPropertyDescriptor(Platform, 'Version')!
    Object.defineProperty(Platform, 'Version', { configurable: true, get: () => version })
    direct.no.fast = reason
    const { here, step, target, note } = await shown(`ways-${reason}${version}`)
    // The slow one would fail for the same reason.
    expect(direct.asked).toEqual(['fast'])
    expect({ step, note }).toEqual({ step: 'code', note: text })
    expect(target).toEqual({ hosts: [HOME], port: 47_653, pin: 'c'.repeat(64) })
    await here.close()
    expect(direct.asked).toEqual(['fast', 'close'])

    door.hosts = []
    const alone = await shown(`ways-alone-${reason}${version}`)
    expect(alone).toMatchObject({ step: 'failed', problem: text, note: null, places: [] })
    Object.defineProperty(Platform, 'Version', before)
  },
)

it('takes only the ways that are switched on', async () => {
  WAYS.fast = false
  const slow = await shown('ways-only-slow')
  expect(direct.asked).toEqual(['slow'])
  await slow.here.close()

  Object.assign(WAYS, { fast: true, slow: false })
  direct.no.fast = 'FAILED'
  direct.asked = []
  const fast = await shown('ways-only-fast')
  expect(direct.asked).toEqual(['fast'])
  expect(fast.target!.network).toBeUndefined()
  await fast.here.close()

  WAYS.fast = false
  direct.asked = []
  const wifi = await shown('ways-only-wifi')
  expect(direct.asked).toEqual([])
  expect(wifi).toMatchObject({ step: 'code', note: null, places: [HOME] })
  await wifi.here.close()
  door.hosts = []
  expect(await shown('ways-none')).toMatchObject({ step: 'failed', problem: NO_NETWORK.phone })

  Object.assign(WAYS, { fast: true, sameWifi: false })
  Object.assign(door, { hosts: [HOME] })
  direct.no.fast = null
  const own = await shown('ways-no-wifi')
  expect(own).toMatchObject({ target: { hosts: [] }, places: [DIRECT] })
  await own.here.close()
})

it('ends a network that is still being made as soon as the user closes it', async () => {
  direct.ms = 5000
  const { here, now, states } = await start('ways-stop')
  const listen = jest.spyOn(native, 'listen')
  const opening = here.open({ ids: [], shows: true })
  await until(() => direct.asked.includes('fast'))
  const before = Date.now()
  await here.close()
  await opening
  expect(Date.now() - before).toBeLessThan(1000)
  await wait(50)
  // It does not go on to the slow one either.
  expect(direct).toMatchObject({ asked: ['fast', 'close'], group: null })
  expect(now().step).toBe('closed')
  expect(states.map(({ step }) => step)).not.toContain('code')
  // Not even for a moment.
  expect(listen).not.toHaveBeenCalled()
  listen.mockRestore()
  // And the next one has to wait for nothing.
  direct.ms = 0
  await here.open({ ids: [], shows: true })
  expect(now().step).toBe('code')
  await here.close()
})

it('ends its network also if the door does not answer any more', async () => {
  const { here } = await shown('ways-stuck')
  expect(direct.group).not.toBeNull()
  const stop = jest.spyOn(native, 'stopListening').mockRejectedValueOnce(new Error('Gone'))
  await here.close()
  stop.mockRestore()
  expect(direct.group).toBeNull()
})

it('has a new network when the user comes back', async () => {
  direct.otherFrequency = 2412
  const { here, now, states } = await shown('ways-back')
  const old = direct.group!
  door.putAway()
  door.comeBack()
  await until(() => direct.group && direct.group.number > old.number && now().step === 'code')
  expect(direct.group!.name).not.toBe(old.name)
  // While it is made, nothing is said about the old one.
  expect(states.filter(({ step }) => step === 'making').at(-1)!.note).toBeNull()
  expect(now().address).toContain(direct.group!.name)
  await here.close()
  expect(direct.group).toBeNull()
})

const NETWORK = { name: 'DIRECT-g7-Kites123', password: 'k'.repeat(16) }
/** Another phone that waits in its own network, and whether it is in the same Wi-Fi as well. */
async function other(name: string, hosts: string[]) {
  const { theirs } = await start(name)
  network.pc = new ListeningSide(
    {
      ...theirs,
      ...{ devices: new DeviceStore(theirs.database), ownFolders: [], name: 'Other phone' },
      ...{ kind: 'phone', sumOf: native.sum },
      ...{ keepAwake: () => undefined, changed: () => undefined },
    },
    () =>
      Promise.resolve({ hosts, port: 47_653, pin: PIN, network: NETWORK, close: async () => {} }),
  )
  const { address } = await network.pc.open({ ids: [] })
  return address!
}

it('joins the network of the other phone after a yes, and leaves it afterwards', async () => {
  const address = await other('ways-join-there', [])
  network.direct = DIRECT
  const { here, now } = await start('ways-join')
  await here.open({ ids: [], address })
  expect(now().step).toBe('connect')
  await wait(20)
  expect(direct.asked).toEqual([])
  here.answer(true)
  await until(() => now().step === 'compare')
  expect(direct).toMatchObject({ asked: ['join'], group: { name: NETWORK.name } })
  expect(direct.passwords).toEqual([NETWORK.password])
  await here.close()
  await until(() => direct.group === null)
})

it('says why it could not join, and leaves nothing behind', async () => {
  const address = await other('ways-far-there', [])
  const { here, now } = await start('ways-far')
  direct.no.join = 'FAR'
  await here.open({ ids: [], address })
  here.answer(true)
  await until(() => now().step === 'failed')
  expect(now()).toMatchObject({ problem: NO_LINK.far, note: null })
  // Android keeps its part of Wi-Fi Direct open until it hears that.
  expect(direct.asked).toEqual(['join', 'close'])
  expect(direct.group).toBeNull()
})

it('never ends a newer network with an older one', async () => {
  const address = await other('ways-old-there', [])
  network.direct = DIRECT
  const { here, now } = await start('ways-old')
  await here.open({ ids: [], address })
  here.answer(true)
  await until(() => now().step === 'compare')
  // The last word to the other phone is still under way when this one shows a code of its own.
  let goOn!: () => void
  const late = new Promise<void>((done) => (goOn = done))
  const { call } = native
  const spy = jest.spyOn(native, 'call').mockImplementation(async (...asked) => {
    if (asked[3] === 'end') await late
    return call(...asked)
  })
  await here.open({ ids: [], shows: true })
  const { group } = direct
  expect(group).not.toBeNull()
  goOn()
  await until(() => direct.asked.includes('close'))
  expect(direct.group).toEqual(group)
  spy.mockRestore()
  await here.close()
  expect(direct.group).toBeNull()
})
