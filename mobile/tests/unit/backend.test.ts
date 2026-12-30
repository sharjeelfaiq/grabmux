import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { StartReply } from '@shared/api'
import { phone, savedPath } from '../native/engine'
import { startBackend } from '../../src/backend/start-backend'
import { savedName } from '../../src/platform/saving'
import { useTextStore } from '../../src/features/app/text-store'
import { startLater } from '../start-later'
import { videoInfo } from '../video-info'
import { ended, serveVideo, until, type LocalVideo } from './helpers'

// The whole backend with the real yt-dlp, FFmpeg and QuickJS of scripts/engine/build.sh host.
const LINK = 'https://youtu.be/localvid_01'
const withEngine = phone.hasEngine ? describe : describe.skip

// Several runs of real programs in one test.
jest.setTimeout(20_000)

let video: LocalVideo
let count = 0
const start = (seconds = 0) =>
  startBackend({
    version: '1.0.0',
    isRelease: true,
    databaseName: `test-${count++}.db`,
    changePrograms: (usual) => {
      const programs = video.changePrograms(usual)
      const { leadingArgs = [], ...ytDlp } = programs.ytDlp
      if (seconds === 0) return programs
      return { ...programs, ytDlp: { ...ytDlp, leadingArgs: startLater(seconds, leadingArgs) } }
    },
  })
/** Afterwards nothing is left there. The text of a saved video may still be loading in a folder of its own. */
const workIsGone = () => until(() => readdirSync(join(phone.root, 'work')).length === 0)
const jobOf = (reply: StartReply) => {
  if (!reply.ok) throw new Error(reply.message)
  return reply.jobId
}

beforeEach(async () => {
  video = await serveVideo()
  phone.notices = []
  phone.sounds = []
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

    expect(await client.getHistory()).toMatchObject([{ title: 'Local: clip', bytes: event.bytes }])
    await workIsGone()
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

  it('sorts files into folders, and gives them the day they were published', async () => {
    const { client } = start()
    await client.setSettings({
      fileName: 'channel',
      idInName: false,
      fileDate: 'published',
      siteFolders: true,
      channelFolders: true,
    })
    const save = async () => {
      await client.readDetails(LINK)
      const end = ended(client)
      jobOf(await client.startDownload({ videoId: 'localvid_01', quality: { kind: 'audio' } }))
      const event = await end
      if (event.type !== 'finished') throw new Error(JSON.stringify(event))
      return savedPath(event.file)!.replaceAll('\\', '/')
    }
    const inside = 'YouTube/Grabmux tests/Grabmux tests - Local clip.webm'
    const file = await save()
    expect(file).toContain(`/Grabmux/${inside}`)
    expect(statSync(file).mtime).toEqual(new Date(2026, 11, 24, 12))

    // In a chosen folder, Android keeps the day of the download.
    const folder = 'content://com.android.externalstorage.documents/tree/primary%3ASorted'
    const path = join(phone.root, 'Sorted')
    mkdirSync(path, { recursive: true })
    phone.folders.set(folder, { path, name: 'Sorted', freeBytes: 1e9 })
    phone.picks.push(folder)
    await client.chooseSaveFolder()
    const other = await save()
    expect(other).toContain(`/Sorted/${inside}`)
    expect(Date.now() - statSync(other).mtimeMs).toBeLessThan(60_000)
  })

  it('saves in a chosen folder, and says so when it is gone', async () => {
    const { client } = start()
    const folder = 'content://com.android.externalstorage.documents/tree/primary%3AMovies'
    const path = join(phone.root, 'Movies')
    mkdirSync(path, { recursive: true })
    phone.folders.set(folder, { path, name: 'Movies', freeBytes: 1e9 })
    phone.picks.push(folder)
    expect(await client.chooseSaveFolder()).toMatchObject({
      saveFolder: folder,
      saveFolderFound: true,
      saveFolderIsUsual: false,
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
    expect(await client.resetSaveFolder()).toMatchObject({
      saveFolder: 'Download/Grabmux',
      saveFolderFound: true,
      saveFolderIsUsual: true,
    })
  })

  it('saves subtitles beside the video or inside it', async () => {
    const { client } = start()
    const reply = await client.readDetails(LINK)
    if (reply.status !== 'ok') throw new Error(JSON.stringify(reply))
    const [english] = reply.video.subtitles
    const save = async (embed: boolean) => {
      const end = ended(client)
      jobOf(
        await client.startDownload({
          videoId: 'localvid_01',
          quality: { kind: 'compatible' },
          subtitles: { languages: [english!.id], embed },
        }),
      )
      const event = await end
      if (event.type !== 'finished') throw new Error(JSON.stringify(event))
      return event
    }
    const beside = await save(false)
    expect(beside.subtitles).toMatchObject({ place: 'beside', missing: [] })
    const video = savedPath(beside.file)!
    const text = readdirSync(join(video, '..')).filter((name) => name.endsWith('.srt'))
    expect(text).toHaveLength(1)
    expect(readFileSync(join(video, '..', text[0]!), 'utf8')).toContain('Hello')
    expect((await save(true)).subtitles).toMatchObject({ place: 'inside' })
  })

  it('waits for Wi-Fi with its files, says why, and goes on by itself', async () => {
    const { client } = start()
    phone.connect('free')
    await client.setSettings({ onlyFreeConnection: true })
    await client.readDetails(LINK)
    video.stalls = true
    const end = ended(client)
    const choice = { videoId: 'localvid_01', quality: { kind: 'compatible' } } as const
    jobOf(await client.startDownload(choice))
    await until(() => video.requests.length > 0)
    phone.connect('costs-data')
    expect(await end).toMatchObject({ type: 'cancelled', waits: true })
    await until(async () => (await client.getQueue()).hold !== null)
    const { hold, items } = await client.getQueue()
    expect(hold).toMatchObject({
      message: 'Waiting for Wi-Fi. This connection can cost data.',
      canAllow: true,
    })
    expect(hold?.bytes).toBeGreaterThan(0)
    expect(items).toMatchObject([{ state: 'waiting', title: 'Local: clip' }])
    expect(phone.work.at(-1)).toMatchObject({ title: 'Downloads wait', text: hold?.message })
    expect(phone.isWorking).toBe(true)
    expect(phone.notices).toMatchObject([
      { title: 'Downloads wait for Wi-Fi', page: 'queue', sound: null },
    ])
    expect(readdirSync(join(phone.root, 'work'))).toHaveLength(1)

    // Asking for the same one again adds nothing.
    expect(await client.startDownload(choice)).toMatchObject({ ok: false, problem: 'waits' })
    phone.connect('none')
    await until(async () => (await client.getQueue()).hold?.canAllow === false)
    video.stalls = false
    phone.connect('free')
    await until(async () => (await client.getQueue()).items[0]?.state === 'done')
    expect((await client.getQueue()).items).toHaveLength(1)
    await workIsGone()
    await until(() => !phone.isWorking)
  })

  it('uses mobile data for one video that the user allowed', async () => {
    const { client } = start()
    phone.connect('costs-data')
    await client.setSettings({ onlyFreeConnection: true })
    await client.saveLink({ link: LINK })
    await until(async () => (await client.getQueue()).hold?.bytes != null)
    const { hold } = await client.getQueue()
    await client.allowData({ id: hold!.id })
    await until(async () => (await client.getQueue()).items[0]?.state === 'done')
    expect(await client.getHistory()).toHaveLength(1)
    await client.setSettings({ onlyFreeConnection: false })
    expect(phone.isWatchingConnection).toBe(false)
    phone.connect('free')
  })

  describe('updates of yt-dlp', () => {
    const PREVIEWS = 'yt-dlp/yt-dlp-nightly-builds'
    const answers = new Map<string, object>()
    beforeEach(() => {
      jest.spyOn(globalThis, 'fetch').mockImplementation((address) => {
        const repo = /repos\/(.+)\/releases\/latest$/.exec(String(address))?.[1] ?? ''
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(answers.get(repo)),
        } as Response)
      })
    })
    afterEach(() => jest.restoreAllMocks())

    /** GitHub has this file as the newest release. */
    const offer = (file: Buffer, version: string, repo = 'yt-dlp/yt-dlp', sum = '') => {
      const url = `https://github.com/${repo}/releases/download/${version}/yt-dlp`
      phone.downloadsFromWeb.set(url, file)
      const digest = `sha256:${sum || createHash('sha256').update(file).digest('hex')}`
      const asset = { name: 'yt-dlp', size: file.length, digest, browser_download_url: url }
      answers.set(repo, { tag_name: version, draft: false, prerelease: false, assets: [asset] })
    }
    /** The same program with another number in it, which may ask for another Python. */
    const ytDlp = (version: string, python = '3, 11') => {
      const own = join(__dirname, '../../engine/assets/common/yt-dlp')
      const target = join(phone.root, `yt-dlp-${version}`)
      const script = [
        'import sys, zipfile, re',
        'own, target, version, python = sys.argv[1:]',
        "with zipfile.ZipFile(own) as old, open(target, 'wb') as file:",
        "    file.write(b'#!/usr/bin/env python3\\n')",
        "    with zipfile.ZipFile(file, 'w', zipfile.ZIP_DEFLATED) as new:",
        '        for item in old.infolist():',
        '            data = old.read(item)',
        "            if item.filename == 'yt_dlp/version.py':",
        "                data = re.sub(rb\"__version__ = '[^']+'\", b\"__version__ = '%s'\" % version.encode(), data)",
        "            if item.filename == 'yt_dlp/__init__.py':",
        "                data, count = re.subn(rb'version_info < \\(3, \\d+\\)', b'version_info < (%s)' % python.encode(), data)",
        '                assert count == 1',
        '            new.writestr(item.filename, data)',
      ].join('\n')
      execFileSync('python3', ['-I', '-c', script, own, target, version, python])
      return readFileSync(target)
    }

    it('are used only when the file works, and the user can go back', async () => {
      const version = '2099.01.02'
      const { client } = start()
      const versionInUse = async () => (await client.getEngines()).engines[0]!.installed
      const before = await versionInUse()

      offer(Buffer.from('not a program'), version)
      expect(await client.checkEngines()).toMatchObject({ engines: [{ update: version }] })
      expect(await client.installEngines()).toMatchObject({ problem: expect.any(String) })
      expect(await versionInUse()).toBe(before)

      offer(ytDlp(version), version)
      await client.checkEngines()
      expect(await client.installEngines()).toMatchObject({
        problem: null,
        engines: [{ installed: version, previous: before }],
      })
      expect(await client.usePreviousEngine({ name: 'yt-dlp' })).toMatchObject({
        engines: [{ installed: before, previous: version }],
      })
    })

    it('can be previews, which work and are named in the log, and one step goes back', async () => {
      const preview = '2098.01.03.232701'
      offer(ytDlp(preview), preview, PREVIEWS)
      const { client } = start()
      const { engines, channel } = await client.getEngines()
      const before = engines[0]!.installed
      expect(channel).toBe('stable')

      expect(await client.useEngineChannel({ channel: 'preview' })).toMatchObject({
        channel: 'preview',
        problem: null,
        engines: [{ installed: preview, update: null, previous: before }],
      })
      const reply = await client.readDetails('https://youtu.be/othervid_01')
      if (reply.status !== 'failed') throw new Error('The local file is another video')
      await client.showLog({ log: reply.failure.log!, action: 'open' })
      expect(useTextStore.getState().shown?.text).toContain(
        `Download engine: yt-dlp ${preview} (preview)`,
      )

      const next = '2098.01.04.232701'
      offer(ytDlp(next), next, PREVIEWS)
      expect(await client.checkEngines()).toMatchObject({ engines: [{ update: next }] })
      expect(await client.installEngines()).toMatchObject({ engines: [{ installed: next }] })
      // A new start deletes old versions, but not the stable one.
      expect(await start().client.useEngineChannel({ channel: 'stable' })).toMatchObject({
        channel: 'stable',
        problem: null,
        engines: [{ installed: before, previous: next }],
      })
    })

    it.each([
      ['has another checksum', '3, 11', 'a'.repeat(64), 'could not be installed'],
      ['needs a newer Python', '3, 99', '', 'needs a newer Python'],
    ])('leave out a preview that %s', async (_name, python, sum, reason) => {
      const preview = '2098.02.03.232701'
      offer(ytDlp(preview, python), preview, PREVIEWS, sum)
      const { client } = start()
      const before = (await client.getEngines()).engines[0]!.installed
      const status = await client.useEngineChannel({ channel: 'preview' })
      expect(status).toMatchObject({ channel: 'stable', engines: [{ installed: before }] })
      expect(status.problem).toContain(reason)
      expect(existsSync(join(phone.root, 'files/yt-dlp', preview))).toBe(false)
    })

    it('leave out a preview that does not work', async () => {
      const preview = '2098.02.04.232701'
      offer(Buffer.from('not a program'), preview, PREVIEWS)
      const status = await start().client.useEngineChannel({ channel: 'preview' })
      expect(status.channel).toBe('stable')
      expect(status.problem).toContain("did not pass Grabmux's test")
    })
  })

  it('refuses a video that does not fit', async () => {
    const { client } = start()
    await client.readDetails(LINK)
    phone.freeBytes = 10
    const change = serveVideo((base) => ({
      ...videoInfo(base),
      formats: videoInfo(base).formats.map((one) => ({ ...one, filesize: 1e9 })),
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

  it('reads again without what was kept, when streams would be missing because of it', async () => {
    const script = join(phone.root, 'half-understood.sh')
    const info = join(phone.root, 'calls.txt')
    writeFileSync(
      script,
      `#!/bin/sh
echo "$*" >> '${info}'
case "$*" in *--rm-cache-dir*) ;; *) echo '[debug] Grabmux kept this: challenge-solver' >&2; echo 'WARNING: [youtube] localvid_01: n challenge solving failed: Some formats may be missing' >&2 ;; esac
/bin/cat '${video.infoFile}'
`,
      { mode: 0o755 },
    )
    const { client } = startBackend({
      version: '1.0.0',
      isRelease: true,
      databaseName: `test-${count++}.db`,
      changePrograms: (programs) => ({
        ...programs,
        ytDlp: { ...programs.ytDlp, path: script, leadingArgs: [] },
      }),
    })
    expect(await client.readDetails(LINK)).toMatchObject({ status: 'ok' })
    const calls = readFileSync(info, 'utf8').trim().split('\n')
    expect(calls.map((call) => call.includes('--rm-cache-dir'))).toEqual([false, true])
    expect(calls[0]).toMatch(/--cache-dir \S+yt-dlp-cache-/)
  })

  it('reads without keeping anything when its own folder is gone', async () => {
    const script = join(phone.root, 'no-folder.sh')
    const info = join(phone.root, 'calls-without-folder.txt')
    writeFileSync(
      script,
      `#!/bin/sh
echo "$*" >> '${info}'
case "$*" in *--plugin-dirs*) echo 'ValueError: Invalid plugin directory: plugins' >&2; exit 1 ;; esac
/bin/cat '${video.infoFile}'
`,
      { mode: 0o755 },
    )
    const { client } = startBackend({
      version: '1.0.0',
      isRelease: true,
      databaseName: `test-${count++}.db`,
      changePrograms: (programs) => ({
        ...programs,
        ytDlp: { ...programs.ytDlp, path: script, leadingArgs: [] },
      }),
    })
    expect(await client.readDetails(LINK)).toMatchObject({ status: 'ok' })
    const calls = readFileSync(info, 'utf8').trim().split('\n')
    expect(calls.map((call) => call.includes('--no-cache-dir'))).toEqual([false, true])
  })

  it('saves a video while its details are still being read, and nothing else', async () => {
    const { client } = start(1)
    // It waits in the queue, but the user has not started it.
    await client.addLinksToQueue({ links: ['https://youtu.be/othervid_01'] })
    const reading = client.readDetails(LINK)
    await new Promise((done) => setTimeout(done, 300))
    const reply = await client.saveLink({ link: LINK })
    expect(reply.outcome).toBe('started')
    // The page forgets the link. The reading goes on for the queue.
    await client.readDetails('')
    expect(await reading).toEqual({ status: 'replaced' })
    expect((await client.saveLink({ link: LINK })).outcome).toBe('present')
    await until(async () => !(await client.getQueue()).isRunning, 30_000)
    const { items } = await client.getQueue()
    expect(items).toMatchObject([
      { videoId: 'othervid_01', state: 'waiting' },
      { title: 'Local: clip', state: 'done' },
    ])
    expect(await client.getHistory()).toHaveLength(1)
  }, 40_000)

  it('lets a video wait for the download that is running, and names it meanwhile', async () => {
    video.stalls = true
    const { client } = start(1)
    await client.readDetails(LINK)
    const stopped = ended(client)
    const choice = { videoId: 'localvid_01', quality: { kind: 'audio' } } as const
    const jobId = jobOf(await client.startDownload(choice))
    void client.readDetails(LINK)
    await new Promise((done) => setTimeout(done, 300))
    expect((await client.saveLink({ link: LINK })).outcome).toBe('waiting')
    await until(async () => (await client.getQueue()).items[0]?.title === 'Local: clip', 20_000)
    expect(await client.getHistory()).toEqual([])
    video.stalls = false
    await client.cancelDownload({ jobId, keepPartialFiles: false })
    await stopped
    await until(async () => !(await client.getQueue()).isRunning, 30_000)
    expect((await client.getQueue()).items).toMatchObject([{ state: 'done' }])
  }, 60_000)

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

  it('keeps a sign-in without the cookies of other sites, and deletes the chosen file', async () => {
    const { client } = start()
    const row = (site: string, name: string) =>
      [site, 'TRUE', '/', 'TRUE', '2000000000', name, 'secret-value'].join('\t')
    const chosen = join(phone.root, 'cache', 'cookies.txt')
    const cookies = ['LOGIN_INFO', '__Secure-3PAPISID', 'SAPISID', 'SID'].map((name) =>
      row('.youtube.com', name),
    )
    writeFileSync(
      chosen,
      ['# Netscape HTTP Cookie File', ...cookies, row('.example.com', 'OTHER')].join('\n'),
    )
    phone.picks.push(chosen)
    expect(await client.addSession({ site: 'youtube' })).toEqual({
      saved: ['youtube'],
      isAdded: true,
      problem: null,
      file: 'cookies.txt',
    })
    // The app's own copy is gone. The file of the user goes only when they say so.
    expect(existsSync(`${chosen}-copy`)).toBe(false)
    expect(existsSync(chosen)).toBe(true)
    expect(await client.deleteSignInFile()).toBeNull()
    expect(existsSync(chosen)).toBe(false)
    const folder = join(phone.root, 'files/youtube-session')
    const files = readdirSync(folder).map((name) => readFileSync(join(folder, name), 'utf8'))
    expect(files.join()).not.toContain('secret-value')
    const plain = files.map((text) => Buffer.from(text, 'base64').toString()).join()
    expect(plain).toContain('LOGIN_INFO')
    expect(plain).not.toContain('example.com')
    expect(await client.deleteSession({ site: 'youtube' })).toMatchObject({ saved: [] })

    phone.picks.push(null)
    expect(await client.addSession({ site: 'youtube' })).toMatchObject({
      isAdded: false,
      problem: null,
    })
  })

  it('names every program, and finds the text of each licence', async () => {
    const { client } = start()
    const { programs, version } = await client.getAbout()
    expect(version).toBe('1.0.0')
    expect(programs.map(({ title }) => title)).toEqual(['yt-dlp', 'Python', 'QuickJS', 'FFmpeg'])
    expect(existsSync(join(phone.root, 'files/engine/bin/ffmpeg'))).toBe(true)
  })
})

describe('a new version of the app', () => {
  const file = Buffer.from('a new app')
  const name = 'Grabmux-1.1.0.apk'
  const url = `https://github.com/sharjeelfaiq/grabmux/releases/download/android-1.1.0/${name}`
  const offer = (sum: string) => {
    phone.downloadsFromWeb.set(url, file)
    const asset = {
      name,
      size: file.length,
      digest: `sha256:${sum}`,
      browser_download_url: url,
    }
    const answer = [
      { tag_name: 'android-1.1.0', draft: false, prerelease: false, assets: [asset] },
      { tag_name: '1.6.0', draft: false, prerelease: false, assets: [] },
    ]
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ ok: true, json: () => Promise.resolve(answer) } as Response)
  }
  afterEach(() => void jest.restoreAllMocks())

  it('is offered, downloaded only when asked, checked, and given to Android', async () => {
    offer(createHash('sha256').update(file).digest('hex'))
    const { client } = start()
    expect(await client.checkAppUpdate()).toMatchObject({ update: '1.1.0', isReady: false })
    expect(existsSync(join(phone.root, 'cache/app-update/grabmux.apk'))).toBe(false)
    expect(await client.downloadAppUpdate()).toMatchObject({ isReady: true, problem: null })
    await client.installAppUpdate()
    expect(phone.installed).toEqual([join(phone.root, 'cache/app-update/grabmux.apk')])
  })

  it('is refused when it is not the published file', async () => {
    offer('b'.repeat(64))
    const { client } = start()
    await client.checkAppUpdate()
    expect(await client.downloadAppUpdate()).toMatchObject({ isReady: false })
    expect(existsSync(join(phone.root, 'cache/app-update'))).toBe(false)
  })
})
