import { SelfTestError, type Programs } from '@shared/backend/engines/programs'
import {
  asSelfTestError,
  runForTest,
  TEST_CLIP,
  testClipInfo,
} from '@shared/backend/engines/self-test'
import { checkFile } from '@shared/backend/downloads/check-file'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { fetchStreams } from '@shared/backend/downloads/fetch-streams'
import { findWorkFiles } from '@shared/backend/downloads/fetch-streams'
import { mkdir, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import engine from '../../modules/grabmux-engine'

const TIME_LIMIT_MS = 120_000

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
    throw asSelfTestError(error)
  } finally {
    await rm(folder, { recursive: true, force: true }).catch(() => undefined)
  }
}

async function expectOutput(file: string, args: string[], wanted: string): Promise<void> {
  const [first] = await runForTest(file, args, TIME_LIMIT_MS)
  if (first !== wanted) throw new SelfTestError(`${file} answered "${first}"`)
}

async function saveClip(programs: Programs, folder: string): Promise<void> {
  const clip = async (name: string) => {
    const file = join(folder, `self-test-${name}.webm`)
    await engine.copyAsset(`self-test-${name}.webm`, file)
    return { ext: 'webm', protocol: 'http', url: `file://${file}` }
  }
  const audio = await clip('audio')
  const infoJson = testClipInfo('file:///nowhere', await clip('video'), audio)
  const workFolder = join(folder, 'work')
  await mkdir(workFolder, { recursive: true })
  const settings = downloadSettings({ kind: 'best' }, [])
  // Only this test may read a file as if it were on the web.
  const args = ['--enable-file-urls', ...settings.args]
  const run = await fetchStreams({
    programs,
    video: { id: '' },
    infoJson,
    workFolder,
    settings: { ...settings, args },
  })
  const timer = setTimeout(() => void run.stop(), TIME_LIMIT_MS)
  const { code, output } = await run.result.finally(() => clearTimeout(timer))
  const { merged } = await findWorkFiles(workFolder, settings)
  if (code !== 0 || !merged) throw new SelfTestError(`The test clip was not saved: ${output}`)
  const expected = { ...settings.expects, durationSeconds: TEST_CLIP.durationSeconds }
  const problem = await checkFile(programs.ffprobe.path, merged, expected)
  if (problem) throw new SelfTestError(`The test clip is not complete: ${problem.kind}`)
}
