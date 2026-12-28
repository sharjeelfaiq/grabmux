import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { AppState } from 'react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../../native/engine'
import { openTab } from '../screens'

// The real screen, queue and storage. Only Android and the site are played. What happens at the time
// is tested in desktop/tests/unit/queue/schedule.test.ts, which both apps share.
let App: ComponentType
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const options = { version: '1.0.0', isRelease: false, databaseName: 'schedule.db' }
  globalThis.grabmux = startBackend(options).client
  await grabmux.setSettings({ noticeRead: true })
  await grabmux.addLinksToQueue({ links: ['https://youtu.be/works_00001'] })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})

const press = async (name: string | RegExp, role = 'button') =>
  act(async () => void (await fireEvent.press(screen.getByRole(role as 'button', { name }))))
const queue = () => grabmux.getQueue()

it('asks for the times, gives them to Android, and says what Android has to allow', async () => {
  phone.canStartOnTime = false
  await render(<App />)
  await openTab(/^Downloading/)
  await press('More: All waiting videos')
  await press('Start later')
  await press(/^Start at, minute/, 'combobox')
  await press('25', 'radio')
  await press('Pause at another time', 'switch')
  await press('Set time')
  expect(await screen.findByText(/^The queue starts .*25.* and pauses /)).toBeOnTheScreen()

  const { startAt, pauseAt } = (await queue()).schedule!
  expect([new Date(startAt).getHours(), new Date(startAt).getMinutes()]).toEqual([2, 25])
  expect(new Date(pauseAt!).getHours()).toBe(7)
  expect(phone.alarmAt).toBe(startAt)

  expect(await screen.findByText(/^Android has not allowed Grabmux/)).toBeOnTheScreen()
  await press('Allow in Android')
  expect(phone.canStartOnTime).toBe(true)

  // Without the permission, an alarm cannot start work behind other apps. It only reminds.
  const before = AppState.currentState
  Object.assign(AppState, { currentState: 'background' })
  phone.notices.length = 0
  await act(async () => phone.send('onAlarm', { mayStart: false }))
  expect(phone.notices).toEqual([expect.objectContaining({ title: 'Your queue can start now' })])
  Object.assign(AppState, { currentState: before })

  await press('Do not start by itself')
  await waitFor(() => expect(phone.alarmAt).toBeNull())
  expect((await queue()).schedule).toBeUndefined()
  await press('More: All waiting videos')
  expect(within(screen.root!).getByRole('button', { name: 'Start later' })).toBeOnTheScreen()
})
