import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo } from '@shared/backend/downloads/download-video'
import { SelfTestError, type Programs } from '@shared/backend/engines/programs'
import {
  asSelfTestError,
  runForTest,
  TEST_CLIP,
  testClipInfo,
} from '@shared/backend/engines/self-test'

const TIME_LIMIT_MS = 60_000

/**
 * Proves that the programs work together: each one starts and reports the right
 * version, and yt-dlp saves and merges a tiny clip. Everything stays on this PC.
 */
export async function selfTest(programs: Programs): Promise<void> {
  const folder = await mkdtemp(join(tmpdir(), 'grabmux-self-test-'))
  try {
    await Promise.all([
      expectOutput(programs.ytDlp.path, ['--ignore-config', '--version'], programs.ytDlp.version),
      expectOutput(programs.js.path, ['--version'], `deno ${programs.js.version} `),
      // As text, because Deno colours numbers on a PC where FORCE_COLOR is set.
      expectOutput(programs.js.path, ['eval', '--no-config', 'console.log(`${6 * 7}`)'], '42'),
    ])
    await saveClip(programs, folder)
  } catch (error) {
    throw asSelfTestError(error)
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(
      () => undefined,
    )
  }
}

async function expectOutput(file: string, args: string[], start: string): Promise<void> {
  const [first = ''] = await runForTest(file, args, TIME_LIMIT_MS)
  if (!`${first} `.startsWith(start)) throw new SelfTestError(`${file} answered "${first}"`)
}

async function saveClip(programs: Programs, folder: string): Promise<void> {
  const clip = async (name: string, input: string, codec: string[]) => {
    const source = ['-f', 'lavfi', '-i', `${input}:duration=${TEST_CLIP.durationSeconds}`]
    const args = ['-v', 'error', ...source, ...codec, join(folder, name)]
    await runForTest(programs.ffmpeg.path, args, TIME_LIMIT_MS)
  }
  await Promise.all([
    clip('video.webm', 'testsrc=size=160x90:rate=10', ['-c:v', 'libvpx-vp9']),
    clip('audio.webm', 'sine=frequency=440', ['-c:a', 'libopus']),
  ])

  const server = createServer((request, response) => {
    const name = request.url?.slice(1)
    if (name !== 'video.webm' && name !== 'audio.webm') return response.writeHead(404).end()
    const file = join(folder, name)
    void stat(file).then(({ size }) => {
      response.writeHead(200, { 'Content-Length': size })
      createReadStream(file).pipe(response)
    })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  try {
    const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const saveFolder = join(folder, 'saved')
    await mkdir(saveFolder)
    const format = { ext: 'webm', protocol: 'http' }
    const infoJson = testClipInfo(
      `${address}/watch`,
      { ...format, url: `${address}/video.webm` },
      { ...format, url: `${address}/audio.webm` },
    )
    const settings = downloadSettings({ kind: 'best' }, [])
    const download = downloadVideo({ programs, infoJson, video: TEST_CLIP, settings, saveFolder })
    const timer = setTimeout(() => void download.stop(), TIME_LIMIT_MS)
    const result = await download.result.finally(() => clearTimeout(timer))
    if (result.status !== 'saved') {
      throw new SelfTestError(`The test clip was not saved: ${JSON.stringify(result)}`)
    }
  } finally {
    server.closeAllConnections()
    server.close()
  }
}
