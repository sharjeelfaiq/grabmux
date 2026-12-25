import { SelfTestError, type Programs } from '@shared/backend/engines/programs'
import { checkFile } from '@shared/backend/video/check-file'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { fetchStreams } from '@shared/backend/video/fetch-streams'
import { findWorkFiles } from '@shared/backend/video/fetch-streams'
import { mkdir, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import engine from '../../modules/grabmux-engine'
import { runProgram } from '../platform/run-program'

const TIME_LIMIT_MS = 120_000
const SECONDS = 1

/**
 * Proves that the programs work together: each one starts and reports the right version, and
 * yt-dlp saves and merges a tiny clip that came with the app. Nothing leaves the phone.
 */
export async function selfTest(programs: Programs): Promise<void> {
  const folder = join(engine.folders().cache, `self-test-${randomUUID()}`)
  try {
    await mkdir(folder, { recursive: true })
    const { ytDlp, js } = programs
    const version = [...(ytDlp.leadingArgs ?? []), '--ignore-config', '--version']
    await expectOutput(ytDlp.path, version, ytDlp.version)
    await expectOutput(js.path, ['-e', 'console.log(6 * 7)'], '42')
    await saveClip(programs, folder)
  } catch (error) {
    if (error instanceof SelfTestError) throw error
    throw new SelfTestError(error instanceof Error ? error.message : String(error))
  } finally {
    await rm(folder, { recursive: true, force: true }).catch(() => undefined)
  }
}

async function expectOutput(file: string, args: string[], wanted: string): Promise<void> {
  const lines: string[] = []
  const onLine = (line: string) => lines.push(line)
  const { code } = await runProgram({ file, args, timeLimitMs: TIME_LIMIT_MS, onLine }).finished
  if (code !== 0) throw new SelfTestError(`${file} ended with ${code}: ${lines.join('\n')}`)
  if (lines[0] !== wanted) throw new SelfTestError(`${file} answered "${lines[0]}"`)
}

async function saveClip(programs: Programs, folder: string): Promise<void> {
  const clip = async (name: string) => {
    const file = join(folder, `self-test-${name}.webm`)
    await engine.copyAsset(`self-test-${name}.webm`, file)
    return { ext: 'webm', protocol: 'http', url: `file://${file}` }
  }
  const infoJson = JSON.stringify({
    _type: 'video',
    id: 'self_test',
    title: 'Self-test',
    duration: SECONDS,
    extractor: 'generic',
    extractor_key: 'Generic',
    webpage_url: 'file:///nowhere',
    formats: [
      { ...(await clip('audio')), format_id: 'a', vcodec: 'none', acodec: 'opus' },
      { ...(await clip('video')), format_id: 'v', vcodec: 'vp9', acodec: 'none' },
    ],
  })
  const workFolder = join(folder, 'work')
  await mkdir(workFolder, { recursive: true })
  const settings = downloadSettings({ kind: 'best' }, [])
  // Only this test may read a file as if it were on the web.
  const args = ['--enable-file-urls', ...settings.args]
  const run = await fetchStreams({
    programs,
    infoJson,
    workFolder,
    settings: { ...settings, args },
  })
  const timer = setTimeout(() => void run.stop(), TIME_LIMIT_MS)
  const { code, output } = await run.result.finally(() => clearTimeout(timer))
  const { merged } = await findWorkFiles(workFolder, settings.container)
  if (code !== 0 || !merged) throw new SelfTestError(`The test clip was not saved: ${output}`)
  const expected = { ...settings.expects, durationSeconds: SECONDS }
  const problem = await checkFile(programs.ffprobe.path, merged, expected)
  if (problem) throw new SelfTestError(`The test clip is not complete: ${problem.kind}`)
}
