import type { Failure } from '@shared/facts/problems/failures'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { startBackend } from '@/backend/start-backend'

// What the backend does about an age limit is the same in both apps, see
// desktop/tests/unit/sign-in/session-store.test.ts. This is about what the phone says and offers.
const options = { version: '1.0.0', isRelease: false, databaseName: 'age-check.db' }
globalThis.grabmux = startBackend(options).client
const { FailureMessage } = jest.requireActual<typeof import('@/features/problems/failure-message')>(
  '@/features/problems/failure-message',
)

const show = async (failure: Partial<Failure>) => {
  const nothing = () => undefined
  await render(
    <FailureMessage
      failure={{ kind: 'age-check', site: 'youtube', log: null, ...failure }}
      onTryAgain={nothing}
      onReadAgain={nothing}
      onAnotherLink={nothing}
    />,
  )
}

it('explains the age limit and offers a sign-in with its warnings', async () => {
  await show({ signIn: 'none' })
  expect(screen.getByText('YouTube asks for your age')).toBeOnTheScreen()
  expect(screen.getByText(/only to adults who are signed in.*take a spare one/)).toBeOnTheScreen()
  const use = screen.getByRole('button', { name: 'Use a YouTube sign-in' })
  await act(async () => void (await fireEvent.press(use)))
  expect(await screen.findByText(/Use a spare account, never your main one/)).toBeOnTheScreen()
})

it('says so when the site still refuses', async () => {
  await show({ signIn: 'not-accepted' })
  expect(screen.getByText(/also refuses it with your sign-in/)).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Replace the sign-in' })).toBeOnTheScreen()
})

it('offers no sign-in for a site that has none', async () => {
  await show({ site: 'vimeo' })
  expect(screen.getByText(/so Grabmux cannot save it/)).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: /sign-in/ })).toBeNull()
})
