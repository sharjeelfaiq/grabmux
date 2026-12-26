import type { DetailsReply } from '@shared/api'
import { SettingsStore } from '@shared/backend/database/settings'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { openDatabase } from '@/database/open-database'
import engine from '../native/engine'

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
  const field = screen.getByLabelText('Video link')
  await act(async () => void (await fireEvent.changeText(field, 'https://youtu.be/works_00001')))
  await screen.findByText(/^That was today, .*has not asked YouTube again/)
  for (const text of [/mobile data can cost money/, /take a spare one/, /None of this is sure/]) {
    expect(screen.getByText(text)).toBeOnTheScreen()
  }
  expect(screen.getByRole('button', { name: 'Use a YouTube sign-in' })).toBeOnTheScreen()

  const removed: DetailsReply = {
    status: 'failed',
    failure: { kind: 'removed', site: 'youtube', log: null },
  }
  const read = jest.spyOn(grabmux, 'readDetails').mockResolvedValue(removed)
  const again = screen.getByRole('button', { name: 'Try anyway' })
  await act(async () => void (await fireEvent.press(again)))
  expect(await screen.findByText('This video was removed')).toBeOnTheScreen()
  expect(read).toHaveBeenCalledTimes(1)
  expect(settings().botChecks).toEqual({})
})
