import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, type ElectronApplication } from '@playwright/test'

const projectRoot = join(import.meta.dirname, '../..')

/** Starts the built app with its own empty profile, never the user's. */
export function launchApp(
  profile = mkdtempSync(join(tmpdir(), 'grabmux-test-')),
): Promise<ElectronApplication> {
  return _electron.launch({ args: [projectRoot, `--user-data-dir=${profile}`] })
}
