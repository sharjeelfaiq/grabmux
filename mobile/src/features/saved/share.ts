import { noteShared } from '@shared/ui/usage/follow-steps'
import engine from '../../../modules/grabmux-engine'
import { savedFile } from '../../platform/saving'

/** Android hands over no longer list in one piece. */
const MOST = 200

/** What the files have in common, so that only apps are offered that can take all of them. */
function commonType(types: readonly string[]): string {
  const [first = '*/*'] = types
  if (types.every((type) => type === first)) return first
  const [kind] = first.split('/')
  return types.every((type) => type.startsWith(`${kind}/`)) ? `${kind}/*` : '*/*'
}

/** Gives the files to another app that the user picks from Android's own list. */
export async function share(...files: string[]): Promise<string | null> {
  if (files.length > MOST) return `Android shares at most ${MOST} files at once. Choose fewer.`
  const all = files.map(savedFile)
  return engine
    .shareFiles(
      all.map(({ address }) => address),
      commonType(all.map(({ type }) => type)),
    )
    .then(
      () => {
        noteShared(files)
        return null
      },
      () => `Android could not share ${files.length === 1 ? 'this file' : 'these files'}.`,
    )
}
