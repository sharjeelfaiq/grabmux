import engine from '../../modules/grabmux-engine'
import { savedFile } from '../../src/platform/saving'
import { check, same, test } from './harness'
import { saveClip } from './save-clip'

// The questions and answers around it are tested in desktop/tests/unit/delete-file.test.ts.
test('knows the sizes of many files at once, and deletes a saved one for good', async () => {
  const { event, client } = await saveClip({ kind: 'best', container: 'mp4' })
  const { address } = savedFile(event.file)
  const missing = address.replace(/\d+$/, '999999')
  // So many that Android is asked for all files in one question.
  const many = Array.from({ length: 5000 }, (_, index) => (index % 2 ? missing : address))
  const began = Date.now()
  const sizes = await engine.savedSizes(many)
  const ms = Date.now() - began
  same(sizes.length, many.length, 'The number of answers')
  same(sizes.slice(0, 2), [event.bytes, null], 'The sizes')
  same(await engine.savedSizes([address, missing]), [event.bytes, null], 'The sizes of a few')
  console.log(`DEVICE-INFO the sizes of 5000 files took ${ms} ms`)
  check(ms < 5000, `It took ${ms} ms`)

  const [saved] = await client.getHistory()
  same(await client.deleteSavedFiles({ id: saved!.id }), null, 'The problem')
  same(await engine.savedBytes(address), null, 'The size of the deleted file')
  same(await client.getHistory(), [], 'The history')
  same(await engine.deleteSaved(address, Date.now()), 'missing', 'Deleting it again')
})
