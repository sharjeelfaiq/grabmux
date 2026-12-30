import type { Part } from '@shared/facts/parts/part'
import { savedFile } from '../../src/platform/saving'
import engine from '../../modules/grabmux-engine'
import { check, same, test } from './harness'
import { control, SERVER } from './local-video'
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

// What happens to a part in pieces is tested in desktop/tests/engine/part-faults.test.ts.
test('goes on with a part when the connection says nothing more', async () => {
  const start = Date.now()
  // From the beginning, because otherwise the silence would meet the search for the full picture.
  const part = { start: 0, end: 2 }
  const quality = { kind: 'best', container: 'mp4', part } as const
  const { isOnlyWhole } = await saveClip(quality, { fault: 'silent=1' })
  const seconds = (Date.now() - start) / 1000
  const requests = await (await fetch(`${SERVER}/requests`)).text()
  await control('')
  check(!isOnlyWhole, 'It downloaded the whole video')
  // It is asked again after 20 seconds. Only after ten minutes would Grabmux end FFmpeg itself.
  check(seconds > 15 && seconds < 90, `It took ${seconds} seconds`)
  check(/bytes=[1-9]/.test(requests), `It did not go on where it stopped: ${requests}`)
})

// More about sponsor parts is tested in desktop/tests/engine/sponsors.test.ts.
test('leaves out what SponsorBlock tells about this video', async () => {
  const usual = globalThis.fetch
  const asked: string[] = []
  const segments = [{ category: 'sponsor', segment: [2, 3], videoDuration: 3 }]
  globalThis.fetch = (input, init) => {
    const url = String(input)
    if (!url.startsWith('https://sponsor.ajay.app/')) return usual(input, init)
    asked.push(url.split('?')[0]!)
    return Promise.resolve(new Response(JSON.stringify([{ videoID: 'localvid_01', segments }])))
  }
  try {
    const quality = { kind: 'best', container: 'mp4' } as const
    const { event } = await saveClip(quality, {}, { sponsorParts: 'remove' })
    same(event.notes, [], 'What did not work')
    const whole = await saveClip(
      { ...quality, keepsSponsors: true },
      {},
      { sponsorParts: 'remove' },
    )
    check(event.bytes < whole.event.bytes, `${event.bytes} of ${whole.event.bytes} bytes`)
  } finally {
    globalThis.fetch = usual
  }
  // The beginning of the code of localvid_01, and nothing else.
  same(asked, ['https://sponsor.ajay.app/api/skipSegments/fa49'], 'The question')
})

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
