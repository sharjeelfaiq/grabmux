import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Share } from 'react-native'
import { ForAFriend } from '@/features/settings/for-a-friend'

const press = () =>
  act(
    async () =>
      void (await fireEvent.press(
        screen.getByRole('button', { name: 'Send Grabmux to a friend' }),
      )),
  )

it('hands one sentence to the Share menu, and nothing else', async () => {
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined })
  await render(<ForAFriend />)
  expect(share).not.toHaveBeenCalled()
  await press()
  expect(share.mock.calls).toEqual([
    [
      {
        message:
          'Grabmux saves videos that you may keep, as files on your phone or PC. It is free and has no ads. https://grabmux.app',
      },
    ],
  ])
})

it('says nothing when the menu was closed, and tells when it did not open', async () => {
  const share = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'dismissedAction', activityType: undefined })
  await render(<ForAFriend />)
  await press()
  expect(screen.queryByRole('alert')).toBeNull()
  share.mockRejectedValue(new Error('no menu'))
  await press()
  expect(screen.getByText('Android could not open its Share menu.')).toBeOnTheScreen()
})
