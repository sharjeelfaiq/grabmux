import engine from '../../../modules/grabmux-engine'
import { savedFile } from '../../platform/saving'

/** Gives the file to another app that the user picks from Android's own list. */
export async function share(file: string): Promise<string | null> {
  const { address, type } = savedFile(file)
  return engine.shareVideo(address, type).then(
    () => null,
    () => 'Android could not share this file.',
  )
}
