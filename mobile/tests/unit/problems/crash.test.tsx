import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { Text } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { CrashGate } from '@/features/problems/crash-page'

const press = async (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))
let isBroken = false
const Page = () => {
  if (isBroken) throw new Error('No “My holiday” at https://example.com/video')
  return <Text>All is well</Text>
}

beforeAll(() => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const options = { version: '1.0.0', isRelease: false, databaseName: 'crash.db' }
  globalThis.grabmux = startBackend(options).client
  // React writes each of these errors there too.
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
})

it('shows a calm page in place of one with an error, and copies the report', async () => {
  const copy = jest.spyOn(Clipboard, 'setStringAsync').mockResolvedValue(true)
  isBroken = true
  await render(
    <CrashGate>
      <Page />
    </CrashGate>,
  )
  expect(screen.getByText('Something went wrong')).toBeOnTheScreen()
  await press('Copy report')
  expect(await screen.findByText(/^The report was copied/)).toBeOnTheScreen()
  const report = copy.mock.lastCall![0]
  expect(report).toContain('No ... at ...')
  expect(report).not.toMatch(/holiday|example\.com/)
  isBroken = false
  await press('Open again')
  expect(screen.getByText('All is well')).toBeOnTheScreen()
})

it('stays open after an error outside the screens', async () => {
  const earlier = jest.fn()
  ErrorUtils.setGlobalHandler(earlier)
  const isDev = __DEV__
  Object.assign(globalThis, { __DEV__: false })
  try {
    await render(
      <CrashGate>
        <Page />
      </CrashGate>,
    )
    const fail = (isFatal: boolean) =>
      act(async () => ErrorUtils.getGlobalHandler()(new Error('Lost'), isFatal))
    await fail(false)
    expect(screen.getByText('All is well')).toBeOnTheScreen()
    await fail(true)
    expect(screen.getByText('Something went wrong')).toBeOnTheScreen()
    expect(earlier).not.toHaveBeenCalled()
    expect((await grabmux.getHealth()).crashes).toBe(3)
  } finally {
    Object.assign(globalThis, { __DEV__: isDev })
  }
})
