import { readFileSync } from 'node:fs'
import { promiseOf } from '@shared/backend/send/wire'
import { ask, door } from '../../native/door'
import { phone } from '../../native/engine'
import { OTHER, start, until, wait } from './devices'

// The phone that shows the code, with its real backend. Android's part of the door is played, and the other
// phone is the real side that calls.

const contentOf = (file: string) => readFileSync(phone.pathOf(file.split('#')[0]!), 'utf8')

afterEach(() => Object.assign(door, { hosts: ['192.168.0.7'], isFull: false }))

it('shows a code, and gives its video to the phone that has read it', async () => {
  const { mine, theirs, here, there, now, pair } = await start('kites')
  await here.open({ ids: [mine.id], shows: true })
  expect(now()).toMatchObject({
    step: 'code',
    address: `https://grabmux.app/connect#192.168.0.7/47653/${'c'.repeat(64)}`,
  })
  // Only in its Wi-Fi. The tests on the emulator have one more place.
  expect(door.places).toEqual(['192.168.0.7'])
  await pair([])
  await until(() => there.state.step === 'ask')
  expect(door.isKept).toBe(true)
  there.answer(true)
  await until(() => now().step === 'done' && there.state.step === 'done')
  expect(door.isKept).toBe(false)
  const got = theirs.history.list()[0]!
  expect(got.title).toBe('Clip of kites')
  expect(contentOf(got.file)).toBe('a video of kites')
  await here.close()
  expect(door.port).toBeNull()
}, 20_000)

it('gets a video from the phone that has read the code, and says when there is no room', async () => {
  const { mine, theirs, here, there, now, pair } = await start('boats')
  await here.open({ ids: [], shows: true })
  await pair([theirs.id])
  await until(() => now().step === 'ask')
  here.answer(true)
  await until(() => now().step === 'done' && there.state.step === 'done')
  const got = mine.history.list()[0]!
  expect(got.title).toBe('Clip of boats2')
  expect(contentOf(got.file)).toBe('a video of boats2')

  door.isFull = true
  await here.open({ ids: [], shows: true })
  await there.open({ ids: [theirs.id], address: now().address! })
  await until(() => now().step === 'ask')
  here.answer(true)
  await until(() => now().step === 'failed' && there.state.step === 'failed')
  expect(now().problem).toContain('Not enough space on this device')
  expect(there.state.problem).toContain('Not enough space on the other device')
  await here.close()
}, 20_000)

it('refuses who is not paired, and what is no question of Grabmux', async () => {
  const { mine, here, now } = await start('birds')
  await here.open({ ids: [mine.id], shows: true })
  const said = async (method: string, url: string, body = '{}') => {
    const { status, body: text } = await ask(OTHER, method, url, Buffer.from(body))
    return status === 200 ? (JSON.parse(String(text)) as object) : status
  }
  expect(await said('POST', '/call/offer', '{"items":[]}')).toBe(403)
  expect(await said('GET', '/file/0/0?from=0')).toBe(403)
  expect(await said('PUT', '/file/0/0?from=0')).toBe(403)
  expect(await said('POST', '/call/hello', JSON.stringify({ name: 'x'.repeat(3000) }))).toBe(413)
  const hello = JSON.stringify({ version: 1, name: 'Someone', isKnown: true })
  expect(await said('POST', '/call/hello', hello)).toMatchObject({ isPaired: false })
  expect(await said('POST', '/call/hello', '{')).toBe(400)
  expect(await said('GET', '/file/0/0?from=0')).toBe(403)
  // Whoever has not paired keeps no phone listening that was put away.
  const number = '1'.repeat(64)
  const promise = JSON.stringify({ promise: await promiseOf(number) })
  expect(await said('POST', '/call/pair-begin', promise)).toHaveProperty('number')
  expect(await said('POST', '/call/pair-open', JSON.stringify({ number }))).toEqual({})
  expect(now().step).toBe('compare')
  expect(door.isKept).toBe(false)
  await here.close()
})

it('listens no longer for a paired phone that has gone, whatever a stranger asks', async () => {
  const { mine, here, there, now, pair } = await start('lakes')
  await here.open({ ids: [mine.id], shows: true })
  await pair([])
  await until(() => there.state.step === 'ask')
  const stranger = () => ask('f'.repeat(64), 'POST', '/call/wanted', Buffer.from('{}'))
  expect((await stranger()).status).toBe(403)
  expect(door.isKept).toBe(true)
  // Out of reach for two minutes. The timers of this phone stand still, but its clock goes on.
  door.places = []
  const later = Date.now() + 120_000
  const clock = jest.spyOn(Date, 'now').mockReturnValue(later)
  expect((await stranger()).status).toBe(403)
  clock.mockRestore()
  expect(now().step).toBe('failed')
  expect(door.isKept).toBe(false)
  await here.close()
})

it('makes a new code when the user comes back, for the same videos', async () => {
  const { mine, here, now, states } = await start('trees')
  await here.open({ ids: [mine.id], shows: true })
  door.putAway()
  states.length = 0
  // Another address since then.
  door.hosts = ['192.168.0.8']
  door.comeBack()
  await until(() => now()?.step === 'code' && now().address)
  expect(now().address).toContain('#192.168.0.8/47653/')
  expect(now().going).toMatchObject([{ title: 'Clip of trees' }])
  expect(states.map(({ step }) => step)).not.toContain('closed')
  expect(door.port).toBe(47_653)
  await here.close()
  // Nobody has sending open any more.
  door.comeBack()
  await wait(20)
  expect(door.port).toBeNull()
})

it('listens nowhere without a Wi-Fi, and says why', async () => {
  const { here, now } = await start('rocks')
  door.hosts = []
  await here.open({ ids: [], shows: true })
  expect(now()).toMatchObject({ step: 'failed' })
  // Nor may it make a network of its own.
  expect(now().problem).toContain('A direct link needs the exact location')
  expect(door.port).toBeNull()
})
