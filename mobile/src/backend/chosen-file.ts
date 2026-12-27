import type { ChosenFile } from '@shared/backend/options'
import engine from '../../modules/grabmux-engine'

/** Android's pickers name a file by an address, and only some of them say the folder. */
function folderOf(uri: string): string {
  if (uri.startsWith('content://com.android.providers.downloads.')) return 'Downloads'
  const place = /^content:\/\/com\.android\.externalstorage\.documents\/.*\/([^/]+)$/.exec(uri)?.[1]
  const path = place && decodeURIComponent(place).split(':')[1]
  const folder = path?.split('/').slice(0, -1).join('/')
  return folder ? `the folder ${folder}` : 'the folder where you chose it'
}

/** The cookie file that the user picks. "path" is a copy, which has to be removed after reading. */
export async function pickSessionFile(): Promise<ChosenFile | null> {
  const file = await engine.pickFile()
  if (!file) return null
  const { path, uri, name } = file
  return {
    path,
    name,
    delete: () => engine.takeBack(uri),
    byHand: `Open the Files app of your phone, go to ${folderOf(uri)}, and delete it there.`,
  }
}
