import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'

/** The field for a link, on the page that Search opens. */
export async function linkField() {
  await waitFor(() =>
    expect(
      screen.queryByLabelText('Video link') ?? screen.queryByRole('button', { name: 'Search' }),
    ).toBeTruthy(),
  )
  const search = screen.queryByRole('button', { name: 'Search' })
  if (!screen.queryByLabelText('Video link')) {
    await act(async () => void (await fireEvent.press(search!)))
  }
  return screen.getByLabelText('Video link')
}

/** Opens one of the parts in the bar. */
export const openTab = (name: string | RegExp) =>
  act(async () => void (await fireEvent.press(await screen.findByRole('tab', { name }))))
