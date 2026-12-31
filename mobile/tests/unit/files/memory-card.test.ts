import engine from '../../../modules/grabmux-engine'
import { DOWNLOADS, takesLargeFiles } from '@/platform/saving'
import { roomFor } from '@shared/backend/send/inbox'
import { phone } from '../../native/engine'

// The room of this pretended phone, and not that of the PC.
const mockRoom = () => phone.freeBytes
jest.mock('node:fs/promises', () => ({
  ...jest.requireActual<object>('node:fs/promises'),
  statfs: () => Promise.resolve({ bavail: mockRoom(), bsize: 1 }),
}))

const folder = (id: string) =>
  `content://com.android.externalstorage.documents/tree/${encodeURIComponent(`${id}:Videos`)}`

it('knows a memory card that takes no file over 4 GB', async () => {
  // As a phone with two cards lists its drives.
  jest
    .spyOn(engine, 'readText')
    .mockResolvedValue(
      [
        '/dev/fuse /storage/emulated fuse rw,lazytime,nosuid,nodev,noexec 0 0',
        '/dev/block/vold/public:179,1 /mnt/media_rw/1A2B-3C4D vfat rw,dirsync,nosuid,nodev 0 0',
        '/dev/fuse /storage/1A2B-3C4D fuse rw,lazytime,nosuid,nodev,noexec 0 0',
        '/dev/block/vold/public:179,2 /mnt/media_rw/5E6F-7081 exfat rw,dirsync,nosuid 0 0',
      ].join('\n'),
    )
  expect(await takesLargeFiles(folder('1A2B-3C4D'))).toBe(false)
  for (const large of ['5E6F-7081', 'primary', '9999-9999']) {
    expect(await takesLargeFiles(folder(large))).toBe(true)
  }
  expect(await takesLargeFiles(DOWNLOADS)).toBe(true)
  // The folder of another app, for example a cloud.
  expect(await takesLargeFiles('content://org.example.documents/tree/1A2B-3C4D%3A')).toBe(true)
})

it('counts the room on the card and on the phone, because a file needs both', async () => {
  const card = 'content://tree/card'
  phone.freeBytes = 5e9
  phone.folders.set(card, { path: phone.root, name: 'Card/Videos', freeBytes: 2e9 })
  expect(await roomFor(card)).toBe(2e9)
  expect(await roomFor(DOWNLOADS)).toBe(5e9)
  phone.freeBytes = 1e9
  expect(await roomFor(card)).toBe(1e9)
  // Some folders do not say it.
  phone.folders.set(card, { path: phone.root, name: 'Card/Videos', freeBytes: null })
  expect(await roomFor(card)).toBe(1e9)
})
