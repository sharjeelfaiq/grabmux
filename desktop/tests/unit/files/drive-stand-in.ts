import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, vi } from 'vitest'
import { prepareDrive } from '../../../src/main/platform/drive'

// Folders that stand in for the two kinds of Google Drive. No test looks at the real one of a PC.

const root = mkdtempSync(join(tmpdir(), 'grabmux-drive-'))
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))
afterEach(() => void vi.unstubAllEnvs())

let folders = 0
export const newFolder = (...inside: string[]): string => {
  const folder = join(root, `${folders++}`)
  mkdirSync(join(folder, ...inside), { recursive: true })
  return folder
}

/** Where Grabmux works while the save folder is in Drive. */
export const work = newFolder()
prepareDrive(work, false)

export const standIn = (places: { folder?: string; virtual?: string }): void =>
  void vi.stubEnv('GRABMUX_TEST_DRIVE', JSON.stringify(places))

const alsoStandIn = (places: Parameters<typeof standIn>[0]) =>
  standIn({ ...(JSON.parse(process.env['GRABMUX_TEST_DRIVE'] ?? '{}') as object), ...places })

/** The usual folder of Drive on the PC. */
export function driveFolder(): string {
  const folder = newFolder()
  alsoStandIn({ folder })
  return folder
}

/** The letter that Drive has for itself. Answers with "My Drive" on it. */
export function driveLetter(): string {
  const virtual = newFolder('.shortcut-targets-by-id')
  mkdirSync(join(virtual, 'My Drive'))
  alsoStandIn({ virtual })
  return join(virtual, 'My Drive')
}
