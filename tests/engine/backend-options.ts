import type { BackendOptions } from '../../src/main/backend/backend'
import { EngineUpdates } from '../../src/main/engines/updates'

const unused = () => Promise.reject(new Error('Not used in this test'))

/** Windows features that a backend test does not need. */
export const testOptions = {
  updates: new EngineUpdates({
    programs: unused,
    fetch: unused,
    install: unused,
    previousVersions: unused,
    usePrevious: unused,
  }),
  pickFolder: () => Promise.resolve(null),
  openFile: () => Promise.resolve(''),
  showInFolder: () => undefined,
  readClipboard: () => Promise.resolve(''),
  writeClipboard: () => Promise.resolve(),
} satisfies Partial<BackendOptions>
