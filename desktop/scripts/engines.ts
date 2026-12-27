import { execFile } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'
import { sha256, type EngineRecord } from '../src/main/engines/record.ts'

const run = promisify(execFile)

export interface EngineSource {
  version: string
  url: string
  sha256: string
  files: string[]
  folder?: string
  /** The licence text, when the download does not include it. */
  licenceFile?: { url: string; sha256: string }
}

interface InstalledEngine extends EngineRecord {
  archiveSha256: string
}

/** Saves a URL to a file and deletes it again unless the checksum matches. */
async function downloadVerified(url: string, expected: string, file: string): Promise<void> {
  try {
    const response = await fetchPatiently(url)
    if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}`)
    await pipeline(Readable.fromWeb(response.body as ReadableStream), createWriteStream(file))
    const actual = await sha256(file)
    if (actual !== expected) {
      throw new Error(`Wrong checksum for ${url}\n  expected ${expected}\n  received ${actual}`)
    }
  } catch (error) {
    await rm(file, { force: true })
    throw error
  }
}

/** A server is sometimes busy, or out of reach, for some seconds or for a few minutes. */
async function fetchPatiently(
  url: string,
  waits = [5000, 15_000, 45_000, 135_000],
): Promise<Response> {
  const [wait, ...later] = waits
  const response = await fetch(url).catch((error: unknown) => {
    if (wait === undefined) throw error
    return null
  })
  if (response && (response.status < 500 || wait === undefined)) return response
  await sleep(wait)
  return fetchPatiently(url, later)
}

/** FFmpeg may be bundled only as an LGPL build. */
export function assertLgplBuild(versionOutput: string): void {
  const configuration = /^configuration:.*$/m.exec(versionOutput)?.[0]
  if (!configuration) throw new Error('FFmpeg did not report its build settings')
  for (const flag of ['--enable-gpl', '--enable-nonfree']) {
    if (configuration.split(/\s+/).includes(flag)) {
      throw new Error(`This FFmpeg build uses ${flag} and cannot be bundled`)
    }
  }
}

async function isInstalled(dir: string, source: EngineSource): Promise<boolean> {
  try {
    const record = JSON.parse(
      await readFile(join(dir, 'installed.json'), 'utf8'),
    ) as InstalledEngine
    if (record.archiveSha256 !== source.sha256) return false
    for (const file of source.files) {
      const name = basename(file)
      if ((await sha256(join(dir, name))) !== record.files[name]) return false
    }
    return true
  } catch {
    return false
  }
}

/** Puts the licence text of one program in vendor/licences. */
export async function installLicence(
  vendor: string,
  name: string,
  { licenceFile }: EngineSource,
): Promise<void> {
  if (!licenceFile) return
  const file = join(vendor, 'licences', `${name}.txt`)
  if ((await sha256(file).catch(() => undefined)) === licenceFile.sha256) return
  await mkdir(join(vendor, 'licences'), { recursive: true })
  await downloadVerified(licenceFile.url, licenceFile.sha256, file)
}

/** Puts one program in vendor/<name>. Returns false if it was already there. */
export async function installEngine(
  vendor: string,
  name: string,
  source: EngineSource,
): Promise<boolean> {
  const target = join(vendor, name)
  if (await isInstalled(target, source)) return false

  await mkdir(vendor, { recursive: true })
  const work = await mkdtemp(join(vendor, '.work-'))
  try {
    const download = join(work, basename(new URL(source.url).pathname))
    await downloadVerified(source.url, source.sha256, download)

    let from = work
    if (download.endsWith('.zip')) {
      from = join(work, 'unpacked')
      await mkdir(from)
      // Windows 10 and 11 include bsdtar, which reads zip files.
      const tar = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
      await run(tar, ['-xf', download, '-C', from])
      if (source.folder) from = join(from, source.folder)
    }

    const ready = join(work, 'ready')
    await mkdir(ready)
    const record: InstalledEngine = {
      version: source.version,
      archiveSha256: source.sha256,
      files: {},
    }
    for (const file of source.files) {
      const copy = join(ready, basename(file))
      await copyFile(join(from, file), copy)
      record.files[basename(file)] = await sha256(copy)
    }
    if (name === 'ffmpeg') {
      assertLgplBuild((await run(join(ready, 'ffmpeg.exe'), ['-version'])).stdout)
    }
    await writeFile(join(ready, 'installed.json'), JSON.stringify(record, null, 2) + '\n')

    await rm(target, { recursive: true, force: true })
    await rename(ready, target)
    return true
  } finally {
    await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}
