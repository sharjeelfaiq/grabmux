import type { DetailsReply } from '@shared/api'
import type { FailureKind } from '@shared/facts/problems/failures'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { ComponentType } from 'react'
import { startBackend } from '@/backend/start-backend'
import '../../native/engine'
import { linkField } from '../screens'

// The rules are the same in both apps, see desktop/tests/unit/sites/video-sites.test.ts. This is about the
// field on the phone.
let App: ComponentType
beforeAll(async () => {
  globalThis.fetch = () => Promise.reject(new Error('No internet in tests'))
  const how = { version: '1.0.0', isRelease: false, databaseName: 'password.db' }
  globalThis.grabmux = startBackend(how).client
  await grabmux.setSettings({ noticeRead: true })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  App = (require('@/app') as typeof import('@/app')).App
})

const failed = (kind: FailureKind): DetailsReply => ({
  status: 'failed',
  failure: { kind, site: 'vimeo', log: null },
})

it('asks for the password of a video, and again when it was wrong', async () => {
  const read = jest.spyOn(grabmux, 'readDetails').mockResolvedValue(failed('password'))
  await render(<App />)
  const link = 'https://vimeo.com/900000001'
  const paste = await linkField()
  await act(async () => void (await fireEvent.changeText(paste, link)))
  expect(await screen.findByText('This video has a password')).toBeOnTheScreen()
  const send = () => screen.getByRole('button', { name: 'Read the video' })
  expect(send()).toBeDisabled()
  expect(screen.queryByRole('button', { name: /sign-in/ })).toBeNull()

  read.mockResolvedValue(failed('wrong-password'))
  const field = screen.getByLabelText('Password of the video')
  expect(field.props.secureTextEntry).toBe(true)
  await act(async () => void (await fireEvent.changeText(field, 'red kite 7')))
  await act(async () => void (await fireEvent.press(send())))
  expect(await screen.findByText('This password was not accepted')).toBeOnTheScreen()
  await waitFor(() => expect(read).toHaveBeenLastCalledWith(link, { password: 'red kite 7' }))
  expect(screen.getByLabelText('Password of the video').props.value).toBe('')
})
