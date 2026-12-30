import engine from '../../modules/grabmux-engine'
import { addressesOf, DOWNLOADS, placeOf, savedSizes } from '../../src/platform/saving'
import { same, test } from './harness'
import { saveClip } from './save-clip'

// The copy itself is tested in desktop/tests/unit/settings/backup.test.ts and tests/unit/settings/backup.test.ts.
test('finds the files of a copy that this installation saved in Downloads', async () => {
  const { event } = await saveClip({ kind: 'best', container: 'mp4' })
  const name = placeOf(event.file, DOWNLOADS)
  const files = await addressesOf([name, 'nobody.mp4'], DOWNLOADS)
  same(files[0], event.file, 'The place of the file')
  same(await savedSizes(files), [event.bytes, null], 'The sizes')
  same(
    (await engine.ownDownloads()).some((one) => one.name === name),
    true,
    'The list',
  )
})
