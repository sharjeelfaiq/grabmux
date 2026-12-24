import { render, screen } from '@testing-library/react-native'
import { App } from '@/app'

it('shows its name', async () => {
  await render(<App />)
  expect(screen.getByRole('header')).toHaveTextContent('Grabmux')
})
