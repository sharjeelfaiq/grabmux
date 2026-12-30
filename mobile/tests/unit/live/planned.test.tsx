import type { DetailsReply } from '@shared/api'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState } from 'react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import { phone } from '../../native/engine'
import { linkField } from '../screens'

// The real screen and backend. Only Android and the site are played. When Grabmux looks is tested in
// desktop/tests/unit/live/planned-streams.test.ts, and the recording in tests/device/live.ts.
const HOUR = 60 * 60 * 1000
const TITLE = 'Kites over the hill'
let App: ComponentType
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const options = { version: '1.0.0', isRelease: false, databaseName: 'planned.db' }
  globalThis.grabmux = startBackend(options).client
  await grabmux.setSettings({ noticeRead: true })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})
const press = async (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))

it('waits for a stream with a notification and an alarm, and says what Android may do', async () => {
  phone.canStartOnTime = false
  const startsAt = Date.now() + 5 * HOUR
  const planned = { videoId: 'works_00001', title: TITLE, startsAt, isPremiere: false }
  const reply: DetailsReply = {
    status: 'failed',
    failure: { kind: 'upcoming', site: 'youtube', log: null, planned },
  }
  jest.spyOn(grabmux, 'readDetails').mockResolvedValue(reply)
  await render(<App />)
  const field = await linkField()
  await act(async () => void (await fireEvent.changeText(field, 'https://youtu.be/works_00001')))
  expect(await screen.findByText('This video has not started yet')).toBeOnTheScreen()
  expect(screen.getByText(/^It starts (today|tomorrow) at /)).toBeOnTheScreen()

  await press('Wait and record')
  expect(await screen.findByText(/^Grabmux records it from its start/)).toBeOnTheScreen()
  expect(await screen.findByText(/^Android has not allowed Grabmux/)).toBeOnTheScreen()
  // One look before the start, because the time may change.
  expect(phone.alarmAt).toBe(startsAt - HOUR)
  expect(phone.waiting).toMatch(/^Kites over the hill, (today|tomorrow) at /)

  // Without the permission, an alarm cannot start work behind other apps. It only reminds.
  const before = AppState.currentState
  Object.assign(AppState, { currentState: 'background' })
  phone.notices.length = 0
  await act(async () => phone.send('onAlarm', { mayStart: false }))
  expect(phone.notices).toEqual([
    expect.objectContaining({
      title: 'It is time for a stream or premiere',
      sound: 'needs-you',
    }),
  ])
  Object.assign(AppState, { currentState: before })

  await press(`Stop waiting: ${TITLE}`)
  await waitFor(() =>
    expect(screen.getByText(/^Streams that have not started yet will be here\./)).toBeOnTheScreen(),
  )
  expect(phone.alarmAt).toBeNull()
  expect(phone.waiting).toBeNull()
})
