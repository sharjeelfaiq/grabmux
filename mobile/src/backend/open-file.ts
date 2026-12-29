import engine from '../../modules/grabmux-engine'
import { showText } from '../features/app/text-store'
import { savedFile } from '../platform/saving'

/** A saved file opens in another app, and texts of Grabmux itself on a page. */
export async function openFile(file: string): Promise<string> {
  if (file.startsWith('licence:')) {
    showText({ title: 'Licence', text: await engine.readAsset(`licences/${file.slice(8)}`) })
  } else if (file.endsWith('.log')) {
    showText({ title: 'Log', text: await engine.readText(file) })
  } else {
    const { address, type } = savedFile(file)
    await engine.openVideo(address, type)
  }
  return ''
}

/** Android's own app for files, at the folder that the user chose, or at Downloads. */
export function showInFolder(file: string): void {
  const [folder] = savedFile(file).address.split('/document/')
  const isChosen = folder?.includes('/tree/')
  void engine.showFolder(isChosen && folder ? folder : null).catch(() => undefined)
}
