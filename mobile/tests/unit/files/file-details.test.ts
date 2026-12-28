import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import type { QualityChoice } from '@shared/facts/video/quality'
import { startBackend } from '../../../src/backend/start-backend'
import { phone, savedPath } from '../../native/engine'
import { ended, serveVideo, type LocalVideo } from '../helpers'
import { videoInfo } from '../../video-info'

const LINK = 'https://youtu.be/localvid_01'
const withEngine = phone.hasEngine ? describe : describe.skip
jest.setTimeout(20_000)

let video: LocalVideo
let count = 0
beforeEach(async () => {
  const chapters = [
    { title: 'پہلا حصہ', start_time: 0, end_time: 1.5 },
    { title: 'Two', start_time: 1.5, end_time: 3 },
  ]
  video = await serveVideo((base) => ({ ...videoInfo(base), upload_date: '20261225', chapters }))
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
  await client.setSettings({ fileDetails, chapters: fileDetails, soundCover: 'none' })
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
  const env = { ...process.env, LD_LIBRARY_PATH: join(__dirname, '../../../engine/host') }
  const shown = ['-show_chapters', '-show_entries', 'format_tags']
  const args = ['-v', 'error', ...shown, '-of', 'json', '-i', file]
  const { format, chapters = [] } = JSON.parse(
    execFileSync(ffprobe, args, { env, encoding: 'utf8' }),
  ) as {
    format: { tags?: Record<string, string> }
    chapters?: { tags: { title: string } }[]
  }
  const titles = chapters.map(({ tags }) => tags.title).join(', ')
  const all = Object.entries({ ...format.tags, ...(titles && { chapters: titles }) })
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
      chapters: 'پہلا حصہ, Two',
    })
  })

  it.each([
    { kind: 'audio', format: 'm4a' },
    { kind: 'audio', format: 'mp3', level: 'small' },
    { kind: 'audio', format: 'flac' },
  ] as const)('are those of a song for %j', async (quality) => {
    const facts = { track: 'clip', artists: ['Kite Club'], album: 'Hills', track_number: 3 }
    video.server.closeAllConnections()
    video.server.close()
    video = await serveVideo((base) => ({ ...videoInfo(base), ...facts, release_year: 1987 }))
    const known = { artist: 'Kite Club', album: 'Hills', track: '3', date: '1987' }
    expect(await save(quality)).toMatchObject({ ...known, title: 'clip' })
    const song = { title: 'Red kites', artist: 'Ana', album: '' }
    const corrected = await save({ ...quality, song })
    expect(corrected).toMatchObject({ title: 'Red kites', artist: 'Ana', track: '3' })
    expect(corrected).not.toHaveProperty('album')
  })

  it('are left out when the user turned that off', async () => {
    const tags = await save({ kind: 'compatible' }, false)
    expect(tags).not.toHaveProperty('artist')
    expect(tags).not.toHaveProperty('chapters')
  })
})
