import { WAYS } from '@shared/facts/send/ways'
import { door } from '../../native/door'
import native, { service } from '../../native/sending'
import { start, until } from './devices'

// What keeps the phone at work behind other apps while it sends. The service itself is a part of Android, so it is played.

beforeEach(() => Object.assign(service, { starts: 0, isRefused: false }))
afterEach(() => void (WAYS.darkScreen = true))

/** Both phones are paired, and the other one is asked whether it wants the video. */
async function paired(name: string) {
  const all = await start(name)
  await all.here.open({ ids: [all.mine.id], shows: true })
  const whileCode = { ...service }
  await all.pair([])
  await until(() => all.there.state.step === 'ask')
  return { ...all, whileCode }
}

it('runs once from the paired phone to the end, and leaves the screen to Android', async () => {
  const { here, there, now, whileCode } = await paired('service-once')
  // A dark screen would close the door, so the code could not be read any more.
  expect(whileCode).toMatchObject({ starts: 0, isRunning: false, isScreenKept: true })
  expect(service).toMatchObject({ starts: 1, isRunning: true, isScreenKept: false })
  const kept: boolean[] = []
  const timer = setInterval(() => kept.push(service.isScreenKept), 1)
  there.answer(true)
  await until(() => now().step === 'done')
  clearInterval(timer)
  expect(kept).not.toContain(true)
  expect(service).toMatchObject({ starts: 1, isRunning: false, isScreenKept: false })
  await here.close()
  expect(service.starts).toBe(1)
})

it.each([
  ['Android refuses it', () => void (service.isRefused = true), 1],
  ['it is switched off', () => void (WAYS.darkScreen = false), 0],
])('keeps the screen on while a file moves if %s', async (_why, change, starts) => {
  change()
  const screens = jest.spyOn(native, 'keepScreenOn')
  const { here, there, now } = await paired(`service-${starts}`)
  expect(service).toMatchObject({ isRunning: false, isScreenKept: false })
  screens.mockClear()
  there.answer(true)
  await until(() => now().step === 'done')
  expect(screens.mock.calls).toEqual([[true], [false]])
  expect(service.isScreenKept).toBe(false)
  await here.close()
})

it('ends sending when the user presses Stop in the notification', async () => {
  const { now } = await paired('service-stop')
  service.pressStop()
  await until(() => now().step === 'closed')
  await until(() => !service.isRunning)
  expect(door.port).toBeNull()
})
