import { savedFile } from '../../src/platform/saving'
import engine from '../../modules/grabmux-engine'
import { check, same, test } from './harness'
import { saveClip } from './save-clip'

// The site sends a WebP, which FFmpeg turns into a JPG. More is tested in
// desktop/tests/engine/extra-files.test.ts.
test('saves the preview picture beside the video, and without it', async () => {
  const beside = await saveClip({ kind: 'best', container: 'mp4', extras: ['picture'] })
  same(beside.event.notes, [], 'What did not work')
  const files = (beside.saved.files ?? []).map(({ file }) => savedFile(file))
  same(files.length, 2, 'The number of files')
  const [video, picture] = files.map(({ name }) => name)
  same(picture, video!.replace(/mp4$/, 'jpg'), 'The name of the picture')
  check(((await engine.savedBytes(files[1]!.address)) ?? 0) > 0, 'The picture is missing')

  const alone = await saveClip({ kind: 'files', extras: ['picture'] })
  const { name, address } = savedFile(alone.event.file)
  check(name.endsWith('.jpg'), name)
  same(await engine.savedBytes(address), alone.event.bytes, 'The size of the picture')
  same(alone.saved.files, undefined, 'Other files')
})

test('saves only the subtitles, as a text without times', async () => {
  const wanted = { languages: ['en'], embed: false, format: 'txt' as const }
  const only = { kind: 'files', hasSubtitles: true } as const
  const { event, saved } = await saveClip(only, undefined, {}, wanted)
  same(event.subtitles, { saved: ['English'], missing: [], place: 'alone' }, 'The subtitles')
  const { name, address } = savedFile(event.file)
  check(name.endsWith('.en.txt'), name)
  same(await engine.savedBytes(address), event.bytes, 'The size of the text')
  same(saved.files, undefined, 'Other files')
})

test('saves the description with the link, and the details', async () => {
  const { event, saved } = await saveClip({ kind: 'files', extras: ['description', 'details'] })
  same(event.notes, [], 'What did not work')
  const files = (saved.files ?? []).map(({ file }) => savedFile(file))
  const endings = files.map(({ name }) => name.split('.').at(-1))
  same(endings, ['txt', 'json'], 'The endings')
  for (const { name, address } of files)
    check(((await engine.savedBytes(address)) ?? 0) > 0, `${name} is empty`)
})
