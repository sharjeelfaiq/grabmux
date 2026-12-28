import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'
import { promisify } from 'node:util'
import { sha256, type EngineRecord } from './record'
import { WrongFileError } from '@shared/backend/engines/programs'
import type { Fetch, Release } from '@shared/backend/engines/releases'

/** Stops a download that has gone quiet. A slow one may take as long as it needs. */
const QUIET_MS = 30_000

/**
 * Downloads a release into its own new folder. The folder appears only after the
 * file has matched its published checksum, so a broken download is never used.
 */
export async function installRelease(
  program: string,
  release: Release,
  folder: string,
  fetch: Fetch,
): Promise<void> {
  const partial = `${folder}.partial`
  await rm(partial, { recursive: true, force: true })
  await mkdir(partial, { recursive: true })
  try {
    const isZip = release.url.endsWith('.zip')
    const target = join(partial, isZip ? 'download.zip' : program)
    await downloadVerified(release, target, fetch)
    if (isZip) {
      await extract(target, partial, program)
      await rm(target)
    }
    const files = { [program]: await sha256(join(partial, program)) }
    const record: EngineRecord = { version: release.version, files }
    await writeFile(join(partial, 'installed.json'), JSON.stringify(record, null, 2) + '\n')
    await rm(folder, { recursive: true, force: true })
    await rename(partial, folder)
  } catch (error) {
    await rm(partial, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    throw error
  }
}

async function downloadVerified(release: Release, target: string, fetch: Fetch): Promise<void> {
  const quiet = new AbortController()
  const abort = () => quiet.abort(new Error('The download stopped responding'))
  let timer = setTimeout(abort, QUIET_MS)
  try {
    const response = await fetch(release.url, {
      headers: { 'User-Agent': 'Grabmux' },
      signal: quiet.signal,
    })
    if (!response.ok || !response.body) {
      throw new Error(`The update could not be downloaded (${response.status})`)
    }
    const hash = createHash('sha256')
    let bytes = 0
    const check = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        clearTimeout(timer)
        timer = setTimeout(abort, QUIET_MS)
        bytes += chunk.length
        hash.update(chunk)
        // Never fill the drive with more than the release says it holds.
        done(
          bytes > release.bytes ? new WrongFileError('The update is larger than expected') : null,
          chunk,
        )
      },
    })
    const body = Readable.fromWeb(response.body as ReadableStream)
    await pipeline(body, check, createWriteStream(target), { signal: quiet.signal })
    if (hash.digest('hex') !== release.sha256) {
      throw new WrongFileError('The update does not match its published checksum')
    }
  } finally {
    clearTimeout(timer)
  }
}

/** Takes the one program out of a verified zip file with the tar that Windows includes. */
async function extract(zip: string, folder: string, program: string): Promise<void> {
  const tar = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
  await promisify(execFile)(tar, ['-xf', zip, '-C', folder, program], { windowsHide: true })
}
