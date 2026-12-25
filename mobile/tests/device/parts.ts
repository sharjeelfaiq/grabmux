import type { DownloadEvent } from '@shared/api'
import type { Part } from '@shared/part'
import { startBackend } from '../../src/backend/start-backend'
import { savedFile } from '../../src/platform/saving'
import engine from '../../modules/grabmux-engine'
import { check, same, test, until } from './harness'
import { control, SERVER, useLocalVideo } from './local-video'

// Android's own decoders and encoder make the exact cut, and no computer has those. Where the parts
// begin is tested in desktop/tests/engine/parts.test.ts.
for (const part of [
  { start: 1, end: 2 },
  { start: 1, end: 2, isExact: true },
] satisfies Part[]) {
  test(`saves a part of a video: ${JSON.stringify(part)}`, async () => {
    await control('')
    const { client } = startBackend({
      version: '1.0.0',
      isRelease: false,
      databaseName: `parts-${Date.now()}.db`,
      changePrograms: await useLocalVideo(),
    })
    const reply = await client.readDetails('https://youtu.be/localvid_01')
    check(reply.status === 'ok', JSON.stringify(reply))
    check(!reply.video.isOnlyWhole, 'It would download the whole video')
    const events: DownloadEvent[] = []
    client.onDownloadEvent((event) => void events.push(event))
    const quality = { kind: 'best', container: 'mp4', part } as const
    const started = await client.startDownload({ videoId: 'localvid_01', quality })
    check(started.ok, JSON.stringify(started))
    await until(() => events.some(({ type }) => type !== 'progress'), 'The end', 90_000)
    const event = events.find(({ type }) => type !== 'progress')
    check(event?.type === 'finished', JSON.stringify(event))
    same(event.notes, [], 'What did not work')
    const { address, name } = savedFile(event.file)
    check(name.includes('(0m01s to 0m02s)'), name)
    same(await engine.savedBytes(address), event.bytes, 'The size of the saved file')
    const [saved] = await client.getHistory()
    same(saved?.quality.part, part, 'The part in the history')
    const requests = await (await fetch(`${SERVER}/requests`)).text()
    console.log(`DEVICE-INFO part ${JSON.stringify(part)}: ${event.bytes} bytes\n${requests}`)
  })
}
