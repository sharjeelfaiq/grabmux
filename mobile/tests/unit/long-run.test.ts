import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { startBackend } from '@/backend/start-backend'
import { liveThroughAccidents } from '../../../shared/tests/long-run'
import { world } from '../../../shared/tests/made-up-programs'
import { useMadeUpEngine } from '../made-up-engine'
import engine, { phone, savedPath } from '../native/engine'
import { videoInfo } from '../video-info'

// The backend, the database and the files of the phone app are real. The PC has the same test.
jest.mock('@platform/run-program', () => ({
  runProgram: jest.requireActual<typeof import('../../../shared/tests/made-up-programs')>(
    '../../../shared/tests/made-up-programs',
  ).runMadeUp,
}))
// It takes about a minute.
jest.setTimeout(280_000)

const folder = join(phone.downloads, 'Grabmux')
let backend: ReturnType<typeof startBackend>['backend']
let name = ''

function openGrabmux(databaseName: string): void {
  name = databaseName
  backend = startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName,
    changePrograms: (programs) => programs,
  }).backend
}

/** Android ends the app in the middle of the work. What was written until then is there afterwards. */
async function endApp(): Promise<void> {
  const next = `after-${world.life}.db`
  const { files } = engine.folders()
  const now = new DatabaseSync(join(files, name))
  now.prepare('VACUUM INTO ?').run(join(files, next))
  now.close()
  world.life++
  phone.endApp()
  await backend.stopEverything()
  openGrabmux(next)
}

beforeEach(() => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  useMadeUpEngine()
  world.details = videoInfo('https://media.example')
  Object.defineProperty(phone, 'reached', { get: () => (world.isOnline ? 'yes' : 'no') })
  jest.useFakeTimers({
    doNotFake: [
      'nextTick',
      'setImmediate',
      'clearImmediate',
      'queueMicrotask',
      'performance',
      'hrtime',
    ],
  })
})
afterEach(() => jest.useRealTimers())

it('loses no video in eight hours in which much goes wrong', async () => {
  openGrabmux('long-run.db')
  const { history, growth, ...found } = await liveThroughAccidents({
    backend: () => backend,
    advance: (ms) => jest.advanceTimersByTimeAsync(ms),
    switchOff: endApp,
    files: () =>
      existsSync(folder)
        ? readdirSync(folder).map((one) => readFileSync(join(folder, one), 'utf8'))
        : [],
    // Jest keeps too much itself, so the test for Windows measures it.
    memory: () => 1,
  })
  expect(found).toEqual({
    tooLittle: null,
    lost: [],
    listedTwice: 0,
    otherFiles: 0,
    broken: [],
    unnamed: [],
  })
  expect(history.every(({ file }) => existsSync(savedPath(file)!))).toBe(true)
  expect(growth).toBe(1)
  // Nothing is left of what was cut off.
  expect(readdirSync(join(phone.root, 'work'))).toEqual([])
})
