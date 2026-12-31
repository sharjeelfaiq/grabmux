import type { BackendOptions, BackupSource } from '@shared/backend/options'
import engine from '../../modules/grabmux-engine'
import native from '../../modules/grabmux-engine/backup'
import { keepScreenOn } from './keep-screen-on'

/** So many are asked for before a backup counts as gone. */
const FEW = 5

/** The files with these addresses, which belong to another app, for example to Google Drive. */
export async function sourceOf(uris: readonly string[]): Promise<BackupSource> {
  const found = await native.describe([...uris])
  // A file without a name cannot be known again.
  const files = found.flatMap(({ name, bytes }, index) =>
    name === null ? [] : [{ uri: uris[index]!, place: name, bytes }],
  )
  if (files.length === 0) throw new Error('None of the chosen files can be read')
  return {
    files: files.map(({ place, bytes }) => ({ place, bytes })),
    readText: async (index, most) => (await engine.readShared(files[index]!.uri, most)).text,
    copy: async (index, to, signal) => {
      const stop = () => void native.stop().catch(() => undefined)
      signal.addEventListener('abort', stop)
      try {
        await native.take(files[index]!.uri, to)
      } finally {
        signal.removeEventListener('abort', stop)
      }
    },
    isThere: async () => {
      const some = await native.describe(files.slice(0, FEW).map(({ uri }) => uri))
      return some.some(({ name }) => name !== null)
    },
  }
}

/** What backups need from Android. They have no target, because Android gives no folder of Google Drive. */
export const phoneBackup: NonNullable<BackendOptions['backup']> = {
  pickSource: async () => {
    const uris = await native.pickFiles()
    return uris && sourceOf(uris)
  },
  keepAwake: (isBusy) => keepScreenOn('backup', isBusy),
}
