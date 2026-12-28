import type { DetailsReply } from '@shared/api'
import { SettingsStore } from '@shared/backend/database/settings'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { AppState } from 'react-native'
import type { ComponentType } from 'react'
import { openDatabase } from '@/backend/open-database'
import engine, { phone } from '../../native/engine'
import { linkField } from '../screens'

// The rules are the same in both apps, see desktop/tests/engine/bot-check.test.ts. This is about
// what the phone keeps, says and offers.
const DATABASE = 'bot-check.db'
const settings = () => new SettingsStore(openDatabase(DATABASE, engine.folders().files), 'none')

let App: ComponentType
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  // What an earlier start of the app has left.
  settings().botChecks = { youtube: { at: Date.now(), signIn: 'none' } }
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { start } = require('@/start') as typeof import('@/start')
  // The app looks for updates some seconds later, when this test is over.
  const later = jest.spyOn(globalThis, 'setTimeout').mockReturnValue(undefined as never)
  start({ databaseName: DATABASE })
  later.mockRestore()
  App = (require('@/app') as typeof import('@/app')).App
  /* eslint-enable @typescript-eslint/no-require-imports */
  await grabmux.setSettings({ noticeRead: true })
})

it('warns after a restart before it asks YouTube again, and leaves that to the user', async () => {
  await render(<App />)
  const field = await linkField()
  await act(async () => void (await fireEvent.changeText(field, 'https://youtu.be/works_00001')))
  await screen.findByText(/^That was today, .*has not asked YouTube again/)
  expect(
    screen.getByText(/between Wi-Fi and mobile data.*can cost money.*not sure/),
  ).toBeOnTheScreen()
  const others = screen.getByRole('button', { name: 'Other things to try' })
  await act(async () => void (await fireEvent.press(others)))
  for (const text of [/use a VPN/, /take a spare one/, /None of this is sure/]) {
    expect(screen.getByText(text)).toBeOnTheScreen()
  }
  expect(screen.getByRole('button', { name: 'Use a YouTube sign-in' })).toBeOnTheScreen()

  const removed: DetailsReply = {
    status: 'failed',
    failure: { kind: 'removed', site: 'youtube', log: null },
  }
  const read = jest.spyOn(grabmux, 'readDetails').mockResolvedValue(removed)
  const again = screen.getByRole('button', { name: 'Try again' })
  await act(async () => void (await fireEvent.press(again)))
  expect(await screen.findByText('This video was removed')).toBeOnTheScreen()
  expect(read).toHaveBeenCalledTimes(1)
  expect(settings().botChecks).toEqual({})
})

it('keeps the video, sets the alarm of the phone, and tells when it is time', async () => {
  settings().botChecks = { youtube: { at: Date.now(), signIn: 'none' } }
  jest.spyOn(grabmux, 'readDetails').mockRestore()
  await render(<App />)
  const field = await linkField()
  await act(async () => void (await fireEvent.changeText(field, 'https://youtu.be/works_00002')))
  const keep = await screen.findByRole('button', { name: 'Keep it and remind me later' })
  await act(async () => void (await fireEvent.press(keep)))
  expect(await screen.findByText(/^Grabmux reminds you /)).toBeOnTheScreen()
  const { items, reminders, isRunning } = await grabmux.getQueue()
  expect(items).toEqual([expect.objectContaining({ videoId: 'works_00002', state: 'waiting' })])
  expect([isRunning, reminders?.length]).toEqual([false, 1])
  expect(phone.reminder).toEqual({
    at: reminders![0]!.at,
    title: 'Your videos from YouTube are waiting',
  })

  const before = AppState.currentState
  Object.assign(AppState, { currentState: 'background' })
  // Some hours later.
  const { youtube } = settings().botChecks
  settings().botChecks = { youtube: { ...youtube!, remindAt: Date.now() - 1000 } }
  await act(async () => phone.send('onReminder'))
  await act(async () => phone.send('onReminder'))
  expect(phone.notices).toEqual([
    expect.objectContaining({
      title: 'Your videos from YouTube are waiting',
      sound: 'needs-you',
    }),
  ])
  Object.assign(AppState, { currentState: before })
  expect(await screen.findByText('Try 1 video from YouTube again?')).toBeOnTheScreen()
  await act(
    async () => void (await fireEvent.press(screen.getByRole('button', { name: 'Not now' }))),
  )
  await waitFor(() => expect(screen.queryByText(/^Try 1 video/)).toBeNull())
  expect(phone.reminder).toBeNull()
})
