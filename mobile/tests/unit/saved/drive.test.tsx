import type { HistoryList } from '@shared/api'
import { FILE_GONE } from '@shared/facts/problems/same-words'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startBackend } from '@/backend/start-backend'
import { lookForDrive, toDrive } from '@/features/saved/share'
import { drive } from '../../native/backup'
import engine, { phone } from '../../native/engine'

const options = { version: '1.2.0', isRelease: false, databaseName: 'drive.db' }
globalThis.grabmux = startBackend(options).client
const { SavedFiles } = jest.requireActual<typeof import('@/features/saved/saved-files')>(
  '@/features/saved/saved-files',
)
const { SavedMenu } = jest.requireActual<typeof import('@/features/saved/saved-menu')>(
  '@/features/saved/saved-menu',
)
const { useHistoryStore } = jest.requireActual<typeof import('@shared/ui/saved/history-store')>(
  '@shared/ui/saved/history-store',
)

const source = join(mkdtempSync(join(tmpdir(), 'grabmux-source-')), 'source.mp4')
writeFileSync(source, 'a video')
const save = async (name: string) => {
  const { uri } = await engine.saveVideo(source, null, null, name)
  return `${uri}#${name}`
}
const addressOf = (file: string) => file.split('#')[0]!
const press = (name: string) =>
  act(async () => void (await fireEvent.press(await screen.findByRole('button', { name }))))

const video = (file: string): HistoryList[number] => ({
  ...{ id: 1, videoId: 'kites_00001', title: 'Kites', quality: { kind: 'best' }, file },
  ...{ finishedAt: 1, durationSeconds: 60, bytes: 7 },
})
const menuOf = async (item: HistoryList[number]) => {
  await render(<SavedMenu item={item} canSelect />)
  await press('More: Kites')
}

beforeEach(() => {
  Object.assign(drive, { isThere: true, opens: true, got: [] })
  phone.shared.length = 0
  lookForDrive()
  useHistoryStore.setState({ problem: null })
})

it('hands a saved video to Google Drive, and says nothing about it', async () => {
  const file = await save('Kites.mp4')
  await menuOf(video(file))
  await press('Send: Kites')
  await press('Google Drive: Kites')
  expect(drive.got).toEqual([{ uris: [addressOf(file)], type: 'video/mp4' }])
  expect(phone.shared).toEqual([])
  expect(useHistoryStore.getState().problem).toBeNull()
})

it('offers Google Drive only where it is, and never for a video without its file', async () => {
  const file = await save('Kites.mp4')
  await menuOf({ ...video(file), bytes: null })
  expect(screen.queryByText('Google Drive')).toBeNull()
  await screen.unmount()
  drive.isThere = false
  await menuOf(video(file))
  await press('Send: Kites')
  expect(screen.queryByText('Google Drive')).toBeOnTheScreen()
  // Removed while Grabmux was behind another app.
  await act(() => lookForDrive())
  expect(screen.queryByText('Google Drive')).toBeNull()
  expect(screen.getByRole('button', { name: 'Share: Kites' })).toBeOnTheScreen()
})

it('hands over one chapter of a split video', async () => {
  const [one, two] = [await save('One.mp4'), await save('Two.mp4')]
  const files = [one, two].map((file, index) => ({ title: `Part ${index}`, file, bytes: 7 }))
  await render(<SavedFiles item={{ ...video(one), files }} />)
  await press('Show files: Kites')
  await press('Google Drive: Part 1')
  expect(drive.got).toEqual([{ uris: [addressOf(two)], type: 'video/mp4' }])
})

it('opens nothing for a file that is gone, and the Share menu when Drive does not open', async () => {
  const [film, sound] = [await save('Kites.mp4'), await save('Kites.m4a')]
  expect(await toDrive(film, 'content://gone#Boats.mp4')).toBe(FILE_GONE)
  expect([drive.got, phone.shared]).toEqual([[], []])

  expect(await toDrive(film, sound)).toBeNull()
  expect(drive.got[0]).toMatchObject({ type: '*/*' })

  drive.opens = false
  expect(await toDrive(film)).toBeNull()
  expect(phone.shared).toEqual([`${addressOf(film)} video/mp4`])
  expect(await toDrive(...Array.from({ length: 201 }, () => film))).toBe(
    'Android shares at most 200 files at once. Choose fewer.',
  )
  expect(phone.shared).toHaveLength(1)
})

it('may see Google Drive, and lets no app open the list of a backup by itself', () => {
  const main = join(__dirname, '../../../modules/grabmux-engine/android/src/main')
  const manifest = readFileSync(join(main, 'AndroidManifest.xml'), 'utf8')
  expect(/<queries>[^]*<\/queries>/.exec(manifest)![0]).toContain('com.google.android.apps.docs')
  const [provider] = /<provider[^]*?<\/provider>/.exec(manifest)!
  expect(provider).toContain('android:exported="false"')
  expect(provider).toContain('android:grantUriPermissions="true"')
  const paths = readFileSync(join(main, 'res/xml/grabmux_backup.xml'), 'utf8')
  expect(paths.match(/path="[^"]*"/g)).toEqual(['path="backup/"'])
})
