// Downloads the pinned programs listed in engines.json into vendor/.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { installEngine, installLicence, type EngineSource } from './engines.ts'

const root = join(import.meta.dirname, '..')
const engines = JSON.parse(await readFile(join(root, 'engines.json'), 'utf8')) as Record<
  string,
  EngineSource
>

const results = await Promise.allSettled(
  Object.entries(engines).map(async ([name, source]) => {
    const changed = await installEngine(join(root, 'vendor'), name, source)
    await installLicence(join(root, 'vendor'), name, source)
    console.log(`${name} ${source.version}: ${changed ? 'downloaded and checked' : 'ready'}`)
  }),
)

for (const result of results) {
  if (result.status === 'rejected') {
    console.error(result.reason instanceof Error ? result.reason.message : result.reason)
    process.exitCode = 1
  }
}
