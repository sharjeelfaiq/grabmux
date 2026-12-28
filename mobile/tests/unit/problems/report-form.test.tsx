import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { FEEDBACK_PAGE, HELP_PAGE, REPORT_PAGE, WEBSITE } from '@shared/app-info'
import { reportWords } from '@shared/facts/problems/reports'
import { Linking } from 'react-native'
import { startBackend } from '@/backend/start-backend'

// The screens listen to the backend from their first line, so each test loads them after it.
// As it is when docs/reports.md was followed. tests/unit/app/app.test.tsx has the app of today.
jest.mock('@shared/app-info', () => ({
  ...jest.requireActual<object>('@shared/app-info'),
  REPORT_PAGE: 'https://tally.so/r/abc123',
}))

const press = (name: string) =>
  act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))

it('offers the form without an account first, and opens it with nothing added', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue()
  const { client } = startBackend({ version: '1.0.0', isRelease: false, databaseName: 'report.db' })
  globalThis.grabmux = client
  const { LogButtons } = jest.requireActual<typeof import('@/features/problems/failure-message')>(
    '@/features/problems/failure-message',
  )
  await render(<LogButtons log="a.log" />)
  await press('Log and report')
  expect(screen.getByText(reportWords.besideLog)).toBeOnTheScreen()
  const names = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel)
  await press('Report a problem')
  expect(open).toHaveBeenLastCalledWith(REPORT_PAGE)
  await press('Use GitHub instead')
  expect(open).toHaveBeenLastCalledWith(FEEDBACK_PAGE)
  expect(names).toHaveLength(5)
})

it('opens the help and the website with nothing added', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue()
  const { client } = startBackend({ version: '1.0.0', isRelease: false, databaseName: 'help.db' })
  globalThis.grabmux = client
  const { HelpSettings } = jest.requireActual<typeof import('@/features/settings/app-settings')>(
    '@/features/settings/app-settings',
  )
  const { AboutPage } =
    jest.requireActual<typeof import('@/pages/about-page')>('@/pages/about-page')
  await render(<HelpSettings />)
  await press('Help, opens in your browser')
  expect(open).toHaveBeenLastCalledWith(HELP_PAGE)
  await render(<AboutPage />)
  await press('Open the website')
  expect(open).toHaveBeenLastCalledWith(WEBSITE)
})
