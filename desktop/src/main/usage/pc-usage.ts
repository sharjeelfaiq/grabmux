import { app } from 'electron'
import { createUsage, type UsageTest } from '@shared/backend/usage/create-usage'
import type { Usage, UsageOptions } from '@shared/backend/usage/usage'

type Parts = Pick<UsageOptions, 'fetch' | 'database' | 'history' | 'settings'>

/** Tells how Grabmux is used, after a yes. Undefined when this copy never does that. */
export function createPcUsage(parts: Parts): Usage | undefined {
  // Window tests bring a server on this PC. The packaged app ignores it.
  const test = app.isPackaged ? undefined : process.env['GRABMUX_TEST_USAGE']
  return createUsage({
    ...parts,
    version: app.getVersion(),
    // The tests of the packaged app open it with a folder of their own.
    isRelease: app.isPackaged && !app.commandLine.hasSwitch('user-data-dir'),
    test: test ? (JSON.parse(test) as UsageTest) : undefined,
  })
}
