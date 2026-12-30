import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { AppState } from 'react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import engine, { phone } from '../../native/engine'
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
  const listen = jest.spyOn(AppState, 'addEventListener')
  await render(<App />)
  await openTab(/^Downloading/)
  await press('More: All waiting videos')
  await press('Start later')
  // Android's own clock, once closed without a choice.
  const ask = jest.spyOn(engine, 'pickTime')
  await press(/^Start at: 2:00/)
  expect(ask).toHaveBeenLastCalledWith('Start at', '02:00')
  phone.picks.push('02:26')
  await press(/^Start at: 2:00/)
  await press('Pause at another time', 'switch')
  await press('Set time')
  expect(await screen.findByText(/^The queue starts .*2:26.* and pauses /)).toBeOnTheScreen()

  const { startAt, pauseAt } = (await queue()).schedule!
  expect([new Date(startAt).getHours(), new Date(startAt).getMinutes()]).toEqual([2, 26])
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

  // The user has chosen a clock with 24 hours in Android meanwhile.
  phone.has24Hours = true
  const heard = listen.mock.calls.filter(([name]) => name === 'change')
  await act(async () => heard.forEach(([, listener]) => listener('active')))
  await press('Change time')
  expect(screen.getByRole('button', { name: 'Start at: 02:26' })).toBeOnTheScreen()
  await press('Cancel')

  await press('Do not start by itself')
  await waitFor(() => expect(phone.alarmAt).toBeNull())
  expect((await queue()).schedule).toBeUndefined()
  await press('More: All waiting videos')
  expect(within(screen.root!).getByRole('button', { name: 'Start later' })).toBeOnTheScreen()
})
