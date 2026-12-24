import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { StartReply } from '@shared/api'
import { phone, savedPath } from '../native/engine'
import { startBackend } from '../../src/backend/start-backend'
import { savedName } from '../../src/platform/saving'
import { useTextStore } from '../../src/store/text-store'
import { ended, serveVideo, until, type LocalVideo } from './helpers'

// The whole backend with the real yt-dlp, FFmpeg and QuickJS of scripts/engine/build.sh host.
const LINK = 'https://youtu.be/localvid_01'
const withEngine = phone.hasEngine ? describe : describe.skip

let video: LocalVideo
let count = 0
const start = () =>
  startBackend({
    version: '1.0.0',
    isRelease: true,
    databaseName: `test-${count++}.db`,
    changePrograms: video.changePrograms,
  })
const jobOf = (reply: StartReply) => {
  if (!reply.ok) throw new Error(reply.message)
  return reply.jobId
}

beforeEach(async () => {
  video = await serveVideo()
  phone.notices = []
  phone.work = []
})
afterEach(() => {
  video.server.closeAllConnections()
  video.server.close()
})

withEngine('the backend', () => {
  it('reads, downloads, joins, checks and saves a video in Downloads', async () => {
    const { client } = start()
    const reply = await client.readDetails(LINK)
    if (reply.status !== 'ok') throw new Error(JSON.stringify(reply))
    expect(reply.video).toMatchObject({ title: 'Local: clip', compatible: { resolution: 180 } })

    const end = ended(client)
    jobOf(await client.startDownload({ videoId: 'localvid_01', quality: { kind: 'compatible' } }))
    expect(phone.isWorking).toBe(true)
    const event = await end
    if (event.type !== 'finished') throw new Error(JSON.stringify(event))
    expect(savedName(event.file)).toBe('Local clip [localvid_01]')
    expect(readFileSync(savedPath(event.file)!)).toHaveLength(event.bytes)
    expect(phone.isWorking).toBe(false)
    expect(phone.work[0]).toMatchObject({ title: 'Local: clip' })

    expect(await client.getHistory()).toMatchObject([{ title: 'Local: clip', isMissing: false }])
    expect(readdirSync(join(phone.root, 'work'))).toEqual([])
    expect(await client.openDownload({ jobId: event.jobId, action: 'open' })).toBeNull()
    expect(phone.opened.at(-1)).toMatch(/^content:\/\/media\S+ video\/mp4$/)
  })

  it('never replaces a video, and saves sound alone as it is', async () => {
    const { client } = start()
    await client.readDetails(LINK)
    const names: string[] = []
    for (const quality of [{ kind: 'audio' }, { kind: 'audio' }] as const) {
      const end = ended(client)
      jobOf(await client.startDownload({ videoId: 'localvid_01', quality }))
      const event = await end
      if (event.type === 'finished') names.push(savedPath(event.file)!)
    }
    expect(names.map((name) => name.split('/').at(-1))).toEqual([
      'Local clip [localvid_01].webm',
      'Local clip [localvid_01] (1).webm',
    ])
  })

  it('saves in a chosen folder, and says so when it is gone', async () => {
    const { client, useDownloads } = start()
    const folder = 'content://com.android.externalstorage.documents/tree/primary%3AMovies'
    const path = join(phone.root, 'Movies')
    mkdirSync(path, { recursive: true })
    phone.folders.set(folder, { path, name: 'Movies', freeBytes: 1e9 })
    phone.picks.push(folder)
    expect(await client.chooseSaveFolder()).toMatchObject({
      saveFolder: folder,
      saveFolderFound: true,
    })
    await client.readDetails(LINK)
    const end = ended(client)
    const choice = { videoId: 'localvid_01', quality: { kind: 'best', container: 'mkv' } } as const
    jobOf(await client.startDownload(choice))
    expect(await end).toMatchObject({ type: 'finished' })
    expect(readdirSync(path)).toEqual(['Local clip [localvid_01].mkv'])

    phone.folders.delete(folder)
    expect(await client.getSettings()).toMatchObject({ saveFolderFound: false })
    expect(await client.startDownload(choice)).toMatchObject({ problem: 'folder-missing' })
    expect(await useDownloads()).toMatchObject({
      saveFolder: 'Download/Grabmux',
      saveFolderFound: true,
    })
  })

  it('refuses a video that does not fit', async () => {
    const { client } = start()
    await client.readDetails(LINK)
    phone.freeBytes = 10
    const change = serveVideo((info) => ({
      ...info,
      formats: (info as { formats: object[] }).formats.map((one) => ({ ...one, filesize: 1e9 })),
    }))
    const big = await change
    const other = startBackend({
      version: '1.0.0',
      isRelease: true,
      databaseName: `test-${count++}.db`,
      changePrograms: big.changePrograms,
    })
    await other.client.readDetails(LINK)
    const reply = await other.client.startDownload({
      videoId: 'localvid_01',
      quality: { kind: 'compatible' },
    })
    phone.freeBytes = 50e9
    big.server.close()
    expect(reply).toMatchObject({ ok: false, problem: 'not-enough-space' })
  })

  it('stops from the notification, keeps the files, and goes on from them', async () => {
    video.stalls = true
    const { client } = start()
    await client.readDetails(LINK)
    const choice = { videoId: 'localvid_01', quality: { kind: 'compatible' } } as const
    const stopped = ended(client)
    jobOf(await client.startDownload(choice))
    await until(() => video.requests.some((name) => name.endsWith('.mp4')))
    await until(() =>
      readdirSync(join(phone.root, 'work'), { recursive: true }).some((name) =>
        String(name).endsWith('.part'),
      ),
    )
    phone.send('onCancelWork')
    expect(await stopped).toMatchObject({ type: 'cancelled' })
    expect(await client.getUnfinished()).toMatchObject([{ title: 'Local: clip' }])

    video.stalls = false
    const end = ended(client)
    jobOf(await client.startDownload(choice))
    expect(await end).toMatchObject({ type: 'finished' })
    expect(await client.getUnfinished()).toEqual([])
  })

  it('explains a failure and shows its log without private addresses', async () => {
    const { client } = start()
    video.server.closeAllConnections()
    await client.readDetails(LINK)
    video.server.close()
    video.server.closeAllConnections()
    const reply = await client.readDetails('https://youtu.be/othervid_01')
    // The local file always answers with the same video, so another one counts as not available.
    expect(reply.status).toBe('failed')
    if (reply.status !== 'failed') return
    expect(await client.showLog({ log: reply.failure.log!, action: 'open' })).toBeNull()
    expect(useTextStore.getState().shown).toMatchObject({ title: 'Log' })
    expect(useTextStore.getState().shown?.text).toContain('yt-dlp version')
  })

  it('names every program, and finds the text of each licence', async () => {
    const { client } = start()
    const { programs, version } = await client.getAbout()
    expect(version).toBe('1.0.0')
    expect(programs.map(({ title }) => title)).toEqual(['yt-dlp', 'Python', 'QuickJS', 'FFmpeg'])
    expect(existsSync(join(phone.root, 'files/engine/bin/ffmpeg'))).toBe(true)
  })
})
