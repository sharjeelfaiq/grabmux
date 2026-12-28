import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SessionReply } from '@shared/api'
import { pickSessionFile } from '@/backend/chosen-file'
import { SignInDialog } from '@/features/sign-in/sign-in-dialog'
import engine, { phone } from '../../native/engine'

const added: SessionReply = {
  saved: ['youtube'],
  isAdded: true,
  problem: null,
  file: 'cookies.txt',
}
const press = async (name: string) =>
  void (await fireEvent.press(await screen.findByRole('button', { name })))

/** Opens the dialog and chooses a file, whose deletion ends with this problem. */
async function choose(problem: string | null) {
  const deleteSignInFile = jest.fn().mockResolvedValue(problem)
  const answers = { addSession: jest.fn().mockResolvedValue(added), deleteSignInFile }
  globalThis.grabmux = answers as unknown as typeof grabmux
  const onAdded = jest.fn()
  await render(<SignInDialog site="youtube" onClose={jest.fn()} onAdded={onAdded} />)
  await press('Choose the file')
  await screen.findByText(/"cookies.txt" is still on this phone, and anyone who has it can use/)
  expect(onAdded).not.toHaveBeenCalled()
  expect(deleteSignInFile).not.toHaveBeenCalled()
  return { deleteSignInFile, onAdded }
}

it('deletes the exported file after a press', async () => {
  const { deleteSignInFile, onAdded } = await choose(null)
  await press('Delete the file')
  await waitFor(() => expect(onAdded).toHaveBeenCalledTimes(1))
  expect(deleteSignInFile).toHaveBeenCalledTimes(1)
})

it('keeps the file when the user wants that', async () => {
  const { deleteSignInFile, onAdded } = await choose(null)
  await press('Keep the file')
  expect(onAdded).toHaveBeenCalledTimes(1)
  expect(deleteSignInFile).not.toHaveBeenCalled()
})

it('says how to delete it by hand when Android does not allow it', async () => {
  const { onAdded } = await choose('Grabmux could not delete it. Open the Files app.')
  await press('Delete the file')
  await screen.findByText(/Open the Files app/)
  expect(onAdded).not.toHaveBeenCalled()
  await press('Close')
  expect(onAdded).toHaveBeenCalledTimes(1)
})

it('names the folder if Android tells it, and deletes only the chosen file', async () => {
  const file = join(phone.root, 'cookies.txt')
  writeFileSync(file, 'x')
  phone.picks.push(file)
  const chosen = (await pickSessionFile())!
  expect(chosen.byHand).toContain('go to the folder Download, and')
  expect(await chosen.delete()).toBe(true)
  expect(existsSync(file)).toBe(false)

  for (const [uri, place] of [
    ['content://com.android.providers.downloads.documents/document/msf%3A7', 'Downloads'],
    ['content://com.example.cloud/document/7', 'the folder where you chose it'],
  ] as const) {
    jest.spyOn(engine, 'pickFile').mockResolvedValueOnce({ path: file, uri, name: 'cookies.txt' })
    expect((await pickSessionFile())!.byHand).toContain(`go to ${place}, and`)
  }
})
