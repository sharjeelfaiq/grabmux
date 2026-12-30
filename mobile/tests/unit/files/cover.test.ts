import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Settings } from '@shared/api'
import type { QualityChoice } from '@shared/facts/video/quality'
import { startBackend } from '../../../src/backend/start-backend'
import { phone, savedPath } from '../../native/engine'
import { ended, serveVideo, type LocalVideo } from '../helpers'

const LINK = 'https://youtu.be/localvid_01'
const withEngine = phone.hasEngine ? describe : describe.skip
jest.setTimeout(20_000)

let video: LocalVideo
let count = 0
let answer: { status: number; type: string; bytes: Uint8Array }
const asked: string[] = []
beforeEach(async () => {
  video = await serveVideo()
  asked.length = 0
  const bytes = new Uint8Array(readFileSync(join(__dirname, '../../device/media/cover.webp')))
  answer = { status: 200, type: 'image/webp', bytes }
  jest.spyOn(globalThis, 'fetch').mockImplementation((address) => {
    asked.push(String(address))
    const { status, type, bytes } = answer
    return Promise.resolve({
      ok: status === 200,
      headers: { get: () => type },
      arrayBuffer: () => Promise.resolve(bytes.slice().buffer),
    } as unknown as Response)
  })
})
afterEach(() => {
  jest.restoreAllMocks()
  video.server.closeAllConnections()
  video.server.close()
})

async function save(quality: QualityChoice, settings: Partial<Omit<Settings, 'saveFolder'>> = {}) {
  const { client } = startBackend({
    version: '1.0.0',
    isRelease: true,
    databaseName: `cover-${++count}.db`,
    changePrograms: (programs) => video.changePrograms(programs),
  })
  await client.setSettings(settings)
  await client.readDetails(LINK)
  const end = ended(client)
  await client.startDownload({ videoId: 'localvid_01', quality })
  const event = await end
  if (event.type !== 'finished') throw new Error(JSON.stringify(event))
  return { notes: event.notes, covers: coversIn(savedPath(event.file)!) }
}

function coversIn(file: string): string[] {
  const ffprobe = join(phone.root, 'files/engine/bin/ffprobe')
  const env = { ...process.env, LD_LIBRARY_PATH: join(__dirname, '../../../engine/host') }
  const show = 'stream=codec_name,width,height:stream_disposition=attached_pic'
  const args = ['-v', 'error', '-show_entries', show, '-of', 'json', '-i', file]
  const { streams } = JSON.parse(execFileSync(ffprobe, args, { env, encoding: 'utf8' })) as {
    streams: {
      codec_name: string
      width?: number
      height?: number
      disposition: { attached_pic: number }
    }[]
  }
  return streams
    .filter(({ disposition }) => disposition.attached_pic)
    .map(({ codec_name, width, height }) => `${codec_name} ${width}x${height}`)
}

withEngine('the cover of a saved file', () => {
  it.each([
    { kind: 'audio', format: 'm4a' },
    { kind: 'audio', format: 'mp3', level: 'small' },
  ] as const)('is the picture of the video for %j', async (quality) => {
    expect(await save(quality)).toEqual({ notes: [], covers: ['mjpeg 1280x720'] })
    expect(asked).toContain('https://i.ytimg.com/vi/localvid_01/maxresdefault.jpg')
  })

  it.each([{ kind: 'compatible' }, { kind: 'best', container: 'mkv' }] as const)(
    'is in %j only when the user wants that',
    async (quality) => {
      expect(await save(quality)).toEqual({ notes: [], covers: [] })
      const covers = ['mjpeg 1280x720']
      expect(await save(quality, { videoCover: true })).toEqual({ notes: [], covers })
    },
  )

  it('can be cut to a square, or left out', async () => {
    const quality = { kind: 'audio', format: 'm4a' } as const
    const square = await save(quality, { soundCover: 'square' })
    expect(square).toEqual({ notes: [], covers: ['mjpeg 720x720'] })
    expect(await save(quality, { soundCover: 'none' })).toEqual({ notes: [], covers: [] })
  })

  it('is missing when the site has no picture, and the app says so', async () => {
    answer = { ...answer, status: 404 }
    const quality = { kind: 'audio', format: 'm4a' } as const
    expect(await save(quality)).toEqual({ notes: ['no-cover'], covers: [] })
  })
})
