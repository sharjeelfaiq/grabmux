import type { Part } from '@shared/part'
import { savedFile } from '../../src/platform/saving'
import engine from '../../modules/grabmux-engine'
import { check, same, test } from './harness'
import { SERVER } from './local-video'
import { saveClip } from './save-clip'

// Android's own decoders and encoder make the exact cut, and no computer has those. Where the parts
// begin is tested in desktop/tests/engine/parts.test.ts.
for (const part of [
  { start: 1, end: 2 },
  { start: 1, end: 2, isExact: true },
] satisfies Part[]) {
  test(`saves a part of a video: ${JSON.stringify(part)}`, async () => {
    const { event, saved, isOnlyWhole } = await saveClip({ kind: 'best', container: 'mp4', part })
    check(!isOnlyWhole, 'It downloaded the whole video')
    same(event.notes, [], 'What did not work')
    const { address, name } = savedFile(event.file)
    check(name.includes('(0m01s to 0m02s)'), name)
    same(await engine.savedBytes(address), event.bytes, 'The size of the saved file')
    same(saved.quality.part, part, 'The part in the history')
    const requests = await (await fetch(`${SERVER}/requests`)).text()
    console.log(`DEVICE-INFO part ${JSON.stringify(part)}: ${event.bytes} bytes\n${requests}`)
  })
}

// More about chapters is tested in desktop/tests/engine/split.test.ts.
test('saves one file for each chapter, and can take a saved file back', async () => {
  const quality = { kind: 'best', container: 'mp4', split: {} } as const
  const { event, saved } = await saveClip(quality, { hasChapters: true })
  same(event.notes, [], 'What did not work')
  const files = (saved.files ?? []).map(({ file, bytes }) => ({ ...savedFile(file), bytes }))
  same(
    files.map(({ name }) => name),
    ['01 - One.mp4', '02 - Two.mp4', '03 - Two.mp4'],
    'The files in the history',
  )
  const sizes = files.map(({ bytes }) => bytes ?? 0)
  check(!sizes.includes(0), `A file is missing: ${sizes.join()}`)
  same(event.bytes, saved.bytes, 'The size of all files')
  const { address } = files[2]!
  check(await engine.takeBack(address), 'Android did not delete it')
  same(await engine.savedBytes(address), null, 'The size of the deleted file')
})
