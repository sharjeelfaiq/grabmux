import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { openDatabase } from '@/backend/open-database'
import { startBackend } from '@/backend/start-backend'
import { HistoryStore } from '@shared/backend/database/history'
import { useMadeUpEngine } from '../../made-up-engine'
import native, { drive, putIntoDrive, takeOutOfDrive } from '../../native/backup'
import engine, { phone, savedPath } from '../../native/engine'

const start = (databaseName: string) =>
  startBackend({ version: '1.2.0', isRelease: false, databaseName })
globalThis.grabmux = start('whole-backup.db').client
const { WholeBackupLine, RestoreDialog } = jest.requireActual<
  typeof import('@/features/settings/whole-backup')
>('@/features/settings/whole-backup')
const { BackUpDialog } = jest.requireActual<typeof import('@/features/settings/back-up')>(
  '@/features/settings/back-up',
)
const { setHandOver, useHandOver } = jest.requireActual<
  typeof import('@/features/settings/hand-over-store')
>('@/features/settings/hand-over-store')
const { lookForDrive } =
  jest.requireActual<typeof import('@/features/saved/share')>('@/features/saved/share')
const { useWholeBackup } = jest.requireActual<
  typeof import('@shared/ui/settings/whole-backup-store')
>('@shared/ui/settings/whole-backup-store')

/** The one that lies above the others. */
const press = (name: string) =>
  act(async () => {
    const buttons = await screen.findAllByRole('button', { name })
    await fireEvent.press(buttons.at(-1)!)
  })
// The page asks once a second how far it is.
const says = async (text: string | RegExp) =>
  expect(await screen.findByText(text, {}, { timeout: 5000 })).toBeOnTheScreen()

/** Opens the line in Settings, as after a start of Grabmux with this backend. */
async function show({ client, handOver }: ReturnType<typeof start>) {
  globalThis.grabmux = client
  setHandOver(handOver)
  useWholeBackup.setState(useWholeBackup.getInitialState(), true)
  useHandOver.setState(useHandOver.getInitialState(), true)
  lookForDrive()
  await render(
    <>
      <WholeBackupLine />
      <BackUpDialog />
      <RestoreDialog />
    </>,
  )
  await press('Back up and restore')
}

// A picture, because its check needs no program.
const PICTURE = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(20)])
const source = join(mkdtempSync(join(tmpdir(), 'grabmux-source-')), 'source.jpg')
writeFileSync(source, PICTURE)

/** A picture that this phone has saved. */
async function save(databaseName: string, title: string): Promise<string> {
  const { uri } = await engine.saveVideo(source, null, null, `${title}.jpg`)
  const history = new HistoryStore(openDatabase(databaseName, engine.folders().files))
  const id = `${title.toLowerCase()}_00001`
  history.add({ id, title, durationSeconds: null }, { kind: 'best' }, `${uri}#${title}.jpg`)
  return uri
}

/** What Google Drive has after everything that was handed over so far. */
const inDrive = () =>
  drive.got
    .flatMap(({ uris }) => uris)
    .map((uri) => {
      const list = drive.lists.get(uri)
      if (list !== undefined) return putIntoDrive(decodeURIComponent(uri.split('/').at(-1)!), list)
      const file = savedPath(uri)!
      return putIntoDrive(basename(file), readFileSync(file))
    })

beforeEach(() => {
  // Pictures are checked without the programs, which this computer may not have.
  useMadeUpEngine()
  Object.assign(drive, { isThere: true, opens: true, got: [], picked: null, stops: 0 })
  phone.shared.length = 0
})

afterEach(() => jest.restoreAllMocks())

it('hands everything to Google Drive, asks about it, and brings it back on another phone', async () => {
  const one = start('whole-backup.db')
  const names = ['Kites', 'Boats']
  const saved = await Promise.all(names.map((name) => save('whole-backup.db', name)))
  await show(one)
  await says(/^Back up hands your list and your saved files to the Google Drive app\./)
  await press('Back up')
  await says(/^2 files, .+, and your list\.$/)
  await says('A free Google account has room for 15 GB in all.')
  expect(screen.queryByText(/steps/)).toBeNull()
  expect(drive.got).toEqual([])
  await press('Open Google Drive')
  await says('Did Google Drive save them?')
  await says('Handed to Google Drive: 2 files and your list.')
  expect(drive.got).toHaveLength(1)
  await press('Yes, I pressed Save')
  await says(
    'Handed to Google Drive: 2 files and your list. Google Drive may still need time for them. Look there before you delete anything on this phone.',
  )
  await says('Last backup today')
  await press('Back up')
  await says('Nothing is new since your last backup today.')
  expect(screen.getByRole('button', { name: 'Open Google Drive' })).toBeDisabled()
  await press('Cancel')

  const [list, ...files] = inDrive()
  await screen.unmount()
  // The other phone has none of them.
  for (const uri of saved) rmSync(savedPath(uri)!)
  const other = start('whole-backup-2.db')
  await show(other)
  await press('Restore from a backup')
  await says(/^Android opens its own window for choosing files\./)
  // The first time without the list.
  drive.picked = files.slice(0, 1)
  await press('Choose files')
  await says(
    'The list is missing. Choose the files that begin with Grabmux backup and end with .json too.',
  )
  drive.picked = [list!]
  await press('Choose more files')
  await says('1 has no file here. It comes into your list, where you can choose Download again.')
  // Going back in the picker loses nothing.
  drive.picked = null
  await press('Choose more files')
  drive.picked = files.slice(1)
  await press('Choose more files')
  await says(/^2 will be copied to this PC, /)
  await press('Restore')
  await says('2 videos were restored.')
  expect(await other.client.getHistory()).toHaveLength(2)

  // Again, and nothing is doubled.
  drive.picked = [list!, ...files]
  await press('Restore from a backup')
  await press('Choose files')
  await says('All of these videos are on this PC already.')
  await press('Close')
  expect(screen.queryByText('Restore this backup?')).toBeNull()
})

it('asks again after Android has ended Grabmux, and where the user went back', async () => {
  const name = 'whole-backup-3.db'
  await save(name, 'Dragons')
  await show(start(name))
  await press('Back up')
  await press('Open Google Drive')
  await screen.unmount()

  await show(start(name))
  await says('Before Grabmux closed, it handed 1 file and your list to Google Drive.')
  await act(async () => useHandOver.getState().close())
  await press('Back up')
  await press('No, hand them over again')
  await says('Handed to Google Drive: 1 file and your list.')
  expect(drive.got).toHaveLength(2)
  await press('Stop here')
  await says('Stopped. None of the 1 file counts as backed up.')
})

it('says so where Google Drive is not on the phone', async () => {
  drive.isThere = false
  const name = 'whole-backup-4.db'
  await show(start(name))
  await says(/^Google Drive is not on this phone, so Back up opens the Share menu\./)
  await press('Back up')
  await says('There are no saved files to back up yet.')
  await press('Close')
  await save(name, 'Trees')
  await press('Back up')
  expect(screen.queryByText(/15 GB/)).toBeNull()
  await press('Open the Share menu')
  await says('Did the other app save them?')
  expect(phone.shared).toHaveLength(1)
  await press('Yes, I pressed Save')
  await says(/^Handed to the other app: 1 file and your list\. Look there/)
})

it('stops a copy, and refuses files that cannot be read', async () => {
  const address = putIntoDrive('Kites.jpg', PICTURE, false)
  const { sourceOf } =
    jest.requireActual<typeof import('@/backend/picked-backup')>('@/backend/picked-backup')
  const source = await sourceOf(['content://gone', address])
  expect(source.files).toEqual([{ place: 'Kites.jpg', bytes: null }])
  let end: (error: Error) => unknown = () => undefined
  jest
    .spyOn(native, 'take')
    .mockImplementation(() => new Promise((_done, fail) => void (end = fail)))
  jest.spyOn(native, 'stop').mockImplementation(async () => void end(new Error('Canceled')))
  const stopping = new AbortController()
  const copy = source.copy(0, 'nowhere', stopping.signal)
  stopping.abort()
  await expect(copy).rejects.toThrow('Canceled')

  expect(await source.isThere()).toBe(true)
  takeOutOfDrive(address)
  expect(await source.isThere()).toBe(false)
  await expect(sourceOf(['content://gone'])).rejects.toThrow('None of the chosen files')
})
