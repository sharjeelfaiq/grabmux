import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import type { QualityChoice } from '@shared/quality'
import { startBackend } from '../../src/backend/start-backend'
import { phone, savedPath } from '../native/engine'
import { ended, serveVideo, type LocalVideo } from './helpers'
import { videoInfo } from '../video-info'

const LINK = 'https://youtu.be/localvid_01'
const withEngine = phone.hasEngine ? describe : describe.skip
jest.setTimeout(20_000)

let video: LocalVideo
let count = 0
beforeEach(async () => {
  video = await serveVideo((base) => ({ ...videoInfo(base), upload_date: '20261225' }))
})
afterEach(() => {
  video.server.closeAllConnections()
  video.server.close()
})

async function save(quality: QualityChoice, fileDetails = true) {
  const { client } = startBackend({
    version: '1.0.0',
    isRelease: true,
    databaseName: `details-${++count}.db`,
    changePrograms: (programs) => video.changePrograms(programs),
  })
  await client.setSettings({ fileDetails, soundCover: 'none' })
  await client.readDetails(LINK)
  const end = ended(client)
  await client.startDownload({ videoId: 'localvid_01', quality })
  const event = await end
  if (event.type !== 'finished') throw new Error(JSON.stringify(event))
  expect(event.notes).toEqual([])
  return tagsOf(savedPath(event.file)!)
}

function tagsOf(file: string): Record<string, string> {
  const ffprobe = join(phone.root, 'files/engine/bin/ffprobe')
  const env = { ...process.env, LD_LIBRARY_PATH: join(__dirname, '../../engine/host') }
  const args = ['-v', 'error', '-show_entries', 'format_tags', '-of', 'json', '-i', file]
  const { format } = JSON.parse(execFileSync(ffprobe, args, { env, encoding: 'utf8' })) as {
    format: { tags?: Record<string, string> }
  }
  const all = Object.entries(format.tags ?? {})
  return Object.fromEntries(all.map(([name, text]) => [name.toLowerCase(), text]))
}

withEngine('the details in a saved file', () => {
  it.each([
    { kind: 'compatible' },
    { kind: 'best', container: 'mkv' },
    { kind: 'audio' },
    { kind: 'audio', format: 'm4a' },
    { kind: 'audio', format: 'mp3', level: 'small' },
  ] as const)('can be read back for %j', async (quality) => {
    expect(await save(quality)).toMatchObject({
      title: 'Local: clip',
      artist: 'Grabmux tests',
      date: '2026-12-25',
      comment: 'https://www.youtube.com/watch?v=localvid_01',
    })
  })

  it('are left out when the user turned that off', async () => {
    expect(await save({ kind: 'compatible' }, false)).not.toHaveProperty('artist')
  })
})
