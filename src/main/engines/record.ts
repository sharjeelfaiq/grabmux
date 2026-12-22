import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'

/** Stored as installed.json beside each program. */
export interface EngineRecord {
  version: string
  /** SHA-256 of each file, by name. */
  files: Record<string, string>
}

export async function sha256(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

export async function readRecord(dir: string): Promise<EngineRecord | undefined> {
  try {
    const value = JSON.parse(await readFile(join(dir, 'installed.json'), 'utf8')) as EngineRecord
    return typeof value.version === 'string' && typeof value.files === 'object' ? value : undefined
  } catch {
    return undefined
  }
}

/** True when every recorded file is present and unchanged. */
export async function isIntact(dir: string, record: EngineRecord): Promise<boolean> {
  try {
    const checks = await Promise.all(
      Object.entries(record.files).map(
        async ([name, sum]) => (await sha256(join(dir, name))) === sum,
      ),
    )
    return checks.length > 0 && checks.every(Boolean)
  } catch {
    return false
  }
}
