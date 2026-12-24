import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runProgram } from '../process/run-program'
import { downloadSettings } from '../video/download-settings'
import { downloadVideo } from '../video/download-video'
import type { Programs } from './store'

const TIME_LIMIT_MS = 60_000
const SECONDS = 1

/** Thrown when an engine runs but does not do its job, or does not run at all. */
export class SelfTestError extends Error {}

/**
 * Proves that the programs work together: each one starts and reports the right
 * version, and yt-dlp saves and merges a tiny clip. Everything stays on this PC.
 */
export async function selfTest(programs: Programs): Promise<void> {
  const folder = await mkdtemp(join(tmpdir(), 'grabmux-self-test-'))
  try {
    await Promise.all([
      expectOutput(programs.ytDlp.path, ['--ignore-config', '--version'], programs.ytDlp.version),
      expectOutput(programs.deno.path, ['--version'], `deno ${programs.deno.version} `),
      // As text, because Deno colours numbers on a PC where FORCE_COLOR is set.
      expectOutput(programs.deno.path, ['eval', '--no-config', 'console.log(`${6 * 7}`)'], '42'),
    ])
    await saveClip(programs, folder)
  } catch (error) {
    if (error instanceof SelfTestError) throw error
    throw new SelfTestError(error instanceof Error ? error.message : String(error))
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(
      () => undefined,
    )
  }
}

async function run(file: string, args: string[]): Promise<string[]> {
  const lines: string[] = []
  const onLine = (line: string) => lines.push(line)
  const { code } = await runProgram({ file, args, timeLimitMs: TIME_LIMIT_MS, onLine }).finished
  if (code !== 0) throw new SelfTestError(`${file} ended with ${code}: ${lines.join('\n')}`)
  return lines
}

async function expectOutput(file: string, args: string[], start: string): Promise<void> {
  const [first = ''] = await run(file, args)
  if (!`${first} `.startsWith(start)) throw new SelfTestError(`${file} answered "${first}"`)
}

async function saveClip(programs: Programs, folder: string): Promise<void> {
  const clip = async (name: string, input: string, codec: string[]) => {
    const source = ['-f', 'lavfi', '-i', `${input}:duration=${SECONDS}`]
    await run(programs.ffmpeg.path, ['-v', 'error', ...source, ...codec, join(folder, name)])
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
    const video = { id: 'self_test', title: 'Self-test', durationSeconds: SECONDS }
    const infoJson = JSON.stringify({
      _type: 'video',
      id: video.id,
      title: video.title,
      duration: SECONDS,
      extractor: 'generic',
      extractor_key: 'Generic',
      webpage_url: `${address}/watch`,
      formats: [
        { ...format, format_id: 'a', url: `${address}/audio.webm`, vcodec: 'none', acodec: 'opus' },
        { ...format, format_id: 'v', url: `${address}/video.webm`, vcodec: 'vp9', acodec: 'none' },
      ],
    })
    const settings = downloadSettings({ kind: 'best' }, [])
    const download = downloadVideo({ programs, infoJson, video, settings, saveFolder })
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
