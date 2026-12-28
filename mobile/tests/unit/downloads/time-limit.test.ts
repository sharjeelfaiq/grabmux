import { AppState, type AppStateStatus } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../../native/engine'

// Android 15 and later end the work behind other apps after six hours in a day. The real backend
// runs here, and a video that never ends.
const video = { id: 'aqz-KE-bpKQ', title: 'A very long film', place: 1 }

it('waits when Android ends the work, and goes on when the user opens Grabmux', async () => {
  const seen: ((state: AppStateStatus) => void)[] = []
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_name, listener) => {
    seen.push(listener as (state: AppStateStatus) => void)
    return { remove: () => undefined }
  })
  const appIs = (state: AppStateStatus) => {
    AppState.currentState = state
    for (const tell of seen) tell(state)
  }
  const { client, backend } = startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName: 'time-limit.db',
    // Nothing is read, so the video stays the one that is being saved.
    changePrograms: () => ({ then: undefined }) as never,
  })
  jest.spyOn(backend, 'video:details').mockImplementation(() => new Promise(() => undefined))
  appIs('active')
  await client.addListToQueue({
    name: 'Films',
    quality: { kind: 'best' },
    isNumbered: false,
    start: true,
    videos: [video, { id: 'BaW_jenozKc', title: 'Another', place: 2 }],
  })
  const states = async () => (await client.getQueue()).items.map(({ state }) => state)
  const until = async (isTrue: () => boolean | Promise<boolean>) => {
    while (!(await isTrue())) await new Promise((done) => setTimeout(done, 10))
  }
  await until(() => phone.isWorking)
  expect(await states()).toEqual(['running', 'waiting'])

  appIs('background')
  phone.isWorking = false
  phone.send('onWorkTimeOver')
  await until(async () => (await client.getQueue()).hold !== null)
  const { hold } = await client.getQueue()
  expect(hold?.message).toMatch(/Open Grabmux to go on/)
  await until(async () => (await states())[0] === 'waiting')
  // Android would refuse to start the work again now.
  expect(phone.isWorking).toBe(false)
  expect(phone.notices.at(-1)?.body).toMatch(/Open Grabmux to go on/)

  appIs('active')
  await until(async () => (await states())[0] === 'running')
  expect((await client.getQueue()).hold).toBeNull()
  await until(() => phone.isWorking)
  await backend.stopEverything()
})
