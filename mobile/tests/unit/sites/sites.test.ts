import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { startBackend } from '../../../src/backend/start-backend'
import { savedName } from '../../../src/platform/saving'
import { phone, savedPath } from '../../native/engine'
import { postInfo, tikTokInfo, xInfo } from '../../video-info'
import { ended, serveVideo, until, type LocalVideo } from '../helpers'

// The real yt-dlp and FFmpeg with a clip in the form of TikTok. The site itself is never contacted.
const LINK = 'https://www.tiktok.com/@maker/video/7300000000000000001?_r=1&user_id=2'
const SHORT_LINK = 'https://vm.tiktok.com/ZMkite123/'
const ID = 'tiktok:7300000000000000001'
const withEngine = phone.hasEngine ? describe : describe.skip
jest.setTimeout(20_000)

let video: LocalVideo
let count = 0
const start = () =>
  startBackend({
    version: '1.0.0',
    isRelease: true,
    databaseName: `sites-${count++}.db`,
    changePrograms: (programs) => video.changePrograms(programs),
  })
afterEach(() => {
  video.server.closeAllConnections()
  video.server.close()
})

/** The kinds of streams in a saved file. */
const streamsOf = (file: string) => {
  const ffprobe = join(phone.root, 'files/engine/bin/ffprobe')
  const env = { ...process.env, LD_LIBRARY_PATH: join(__dirname, '../../../engine/host') }
  const args = ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0', '-i', file]
  return execFileSync(ffprobe, args, { env, encoding: 'utf8' }).split('\n').filter(Boolean)
}

withEngine('a video of TikTok', () => {
  beforeEach(async () => (video = await serveVideo(tikTokInfo)))

  it.each([
    [{ kind: 'compatible' }, 'mp4', ['h264', 'aac']],
    [{ kind: 'best', container: 'mkv' }, 'mkv', ['h264', 'aac']],
    [{ kind: 'resolution', resolution: 180, container: 'mp4' }, 'mp4', ['h264', 'aac']],
    // Its own sound, not the music that TikTok lists beside it.
    [{ kind: 'audio' }, 'm4a', ['aac']],
    [{ kind: 'audio', format: 'm4a' }, 'm4a', ['aac']],
  ] as const)('is saved as %j', async (quality, ending, streams) => {
    const { client } = start()
    const reply = await client.readDetails(LINK)
    if (reply.status !== 'ok') throw new Error(JSON.stringify(reply))
    expect(reply.video).toMatchObject({ id: ID, qualities: [{ label: '180p' }], hasPicture: true })
    const end = ended(client)
    expect(await client.startDownload({ videoId: ID, quality })).toMatchObject({ ok: true })
    const event = await end
    if (event.type !== 'finished') throw new Error(JSON.stringify(event))
    expect(savedName(event.file)).toMatch(/^Local clip \[7300000000000000001\]( \(1\))?$/)
    const file = savedPath(event.file)!
    expect(file).toMatch(new RegExp(`\\.${ending}$`))
    expect(streamsOf(file).sort()).toEqual([...streams].sort())
    expect(await client.getHistory()).toMatchObject([{ videoId: ID }])
    expect(video.requests).toEqual(['whole.mp4'])
  })

  it('gets its real name in the queue, also from a short link', async () => {
    const { client } = start()
    const { queue, added } = await client.addLinksToQueue({ links: [SHORT_LINK] })
    expect(added).toBe(1)
    expect(queue.items).toMatchObject([{ videoId: 'tiktok:vm/ZMkite123', title: SHORT_LINK }])
    await client.startQueue()
    await until(async () => (await client.getQueue()).items[0]?.state === 'done')
    expect((await client.getQueue()).items).toMatchObject([{ videoId: ID, title: 'Local: clip' }])
  })
})

withEngine('a video of X', () => {
  beforeEach(async () => (video = await serveVideo(xInfo)))

  it.each([
    [{ kind: 'best', container: 'mkv' }, 'mkv', ['h264', 'aac']],
    [{ kind: 'compatible' }, 'mp4', ['h264', 'aac']],
    [{ kind: 'audio', format: 'm4a' }, 'm4a', ['aac']],
  ] as const)('gets the ID of its post, and is saved as %j', async (quality, ending, streams) => {
    const { client } = start()
    const reply = await client.readDetails('https://twitter.com/kites/status/1900000000000000001')
    const id = 'x:1900000000000000001'
    expect(reply).toMatchObject({ video: { id, title: 'Local: clip', channel: 'Kite Club' } })
    const end = ended(client)
    expect(await client.startDownload({ videoId: id, quality })).toMatchObject({ ok: true })
    const event = await end
    if (event.type !== 'finished') throw new Error(JSON.stringify(event))
    expect(savedName(event.file)).toMatch(/^Local clip \[1900000000000000001\]/)
    const file = savedPath(event.file)!
    expect(file).toMatch(new RegExp(`\\.${ending}$`))
    expect(streamsOf(file).sort()).toEqual([...streams].sort())
  })
})

withEngine('a post with several videos', () => {
  beforeEach(async () => (video = await serveVideo(postInfo)))
  const POST = 'https://www.instagram.com/p/CKitePost01/?igsh=abc'
  const names = ['instagram:CKitePost01#1', 'instagram:CKitePost01#3']
  const isDone = async (client: ReturnType<typeof start>['client']) =>
    until(async () => (await client.getQueue()).items.every(({ state }) => state === 'done'))
  const files = async (client: ReturnType<typeof start>['client']) =>
    (await client.getHistory()).map(({ file }) => savedName(file)).sort()

  it('saves each one under its own name, with one quality', async () => {
    const { client } = start()
    const reply = await client.readDetails(POST)
    if (reply.status !== 'ok') throw new Error(JSON.stringify(reply))
    expect(reply.post).toMatchObject({ photos: 1, videos: names.map((id) => ({ id })) })
    const quality = { kind: 'compatible' } as const
    const unknown = { videoIds: ['instagram:CKitePost01#2'], quality, start: true }
    expect(await client.addPostToQueue(unknown)).toMatchObject({ ok: false })
    const added = await client.addPostToQueue({ videoIds: names, quality, start: true })
    expect(added).toMatchObject({ ok: true, queue: { isRunning: true } })
    await isDone(client)
    expect(await files(client)).toEqual([
      'Video by maker [CKitePost01-1]',
      'Video by maker [CKitePost01-3]',
    ])
  })

  it('is read again for one of them after a restart', async () => {
    const databaseName = `sites-restart.db`
    const open = () =>
      startBackend({
        version: '1.0.0',
        isRelease: true,
        databaseName,
        changePrograms: (programs) => video.changePrograms(programs),
      })
    const first = open()
    await first.client.readDetails(POST)
    const quality = { kind: 'audio' } as const
    await first.client.addPostToQueue({ videoIds: [names[1]!], quality, start: false })
    await first.backend.stopEverything()

    const { client } = open()
    await client.startQueue()
    await isDone(client)
    expect(await client.getHistory()).toMatchObject([{ videoId: names[1] }])
  })
})
