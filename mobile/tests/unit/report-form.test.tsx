import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { FEEDBACK_PAGE, REPORT_PAGE } from '@shared/app-info'
import { reportWords } from '@shared/reports'
import { Linking } from 'react-native'
import { startBackend } from '@/backend/start-backend'
import { LogButtons } from '@/components/failure-message'

// As it is when docs/reports.md was followed. tests/unit/app.test.tsx has the app of today.
jest.mock('@shared/app-info', () => ({
  ...jest.requireActual<object>('@shared/app-info'),
  REPORT_PAGE: 'https://tally.so/r/abc123',
}))

it('offers the form without an account first, and opens it with nothing added', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue()
  const { client } = startBackend({ version: '1.0.0', isRelease: false, databaseName: 'report.db' })
  globalThis.grabmux = client
  await render(<LogButtons log="a.log" />)
  expect(screen.getByText(reportWords.besideLog)).toBeOnTheScreen()
  const names = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel)
  const press = (name: string) =>
    act(async () => void (await fireEvent.press(screen.getByRole('button', { name }))))
  await press('Report a problem')
  expect(open).toHaveBeenLastCalledWith(REPORT_PAGE)
  await press('Use GitHub instead')
  expect(open).toHaveBeenLastCalledWith(FEEDBACK_PAGE)
  expect(names).toHaveLength(4)
})
