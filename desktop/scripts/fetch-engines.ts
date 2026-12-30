// Downloads the pinned programs listed in engines.json into vendor/.
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { installEngine, installLicence, type EngineSource } from './engines.ts'
import { readLibraryTexts, writeFfmpegLicences } from './ffmpeg-libraries.ts'

const root = join(import.meta.dirname, '..')
const engines = JSON.parse(await readFile(join(root, 'engines.json'), 'utf8')) as Record<
  string,
  EngineSource & { buildScripts?: string }
>
const vendor = join(root, 'vendor')

const results = await Promise.allSettled(
  Object.entries(engines).map(async ([name, source]) => {
    const changed = await installEngine(vendor, name, source)
    await installLicence(vendor, name, source)
    if (source.buildScripts) {
      const program = join(vendor, name, 'ffmpeg.exe')
      const { stdout } = await promisify(execFile)(program, ['-version'])
      await writeFfmpegLicences(vendor, stdout, source.buildScripts, await readLibraryTexts(root))
    }
    console.log(`${name} ${source.version}: ${changed ? 'downloaded and checked' : 'ready'}`)
  }),
)

for (const result of results) {
  if (result.status === 'rejected') {
    console.error(result.reason instanceof Error ? result.reason.message : result.reason)
    process.exitCode = 1
  }
}
