import engine from '../../../modules/grabmux-engine'
import { DOWNLOADS, takesLargeFiles } from '@/platform/saving'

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
