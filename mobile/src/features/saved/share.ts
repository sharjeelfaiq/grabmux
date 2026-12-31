import { FILE_GONE } from '@shared/facts/problems/same-words'
import { create } from 'zustand'
import engine from '../../../modules/grabmux-engine'
import backup from '../../../modules/grabmux-engine/backup'
import { savedFile, savedSizes } from '../../platform/saving'

/** Android hands over no longer list in one piece. */
export const MOST = 200

/** What the files have in common, so that only apps are offered that can take all of them. */
function commonType(types: readonly string[]): string {
  const [first = '*/*'] = types
  if (types.every((type) => type === first)) return first
  const [kind] = first.split('/')
  return types.every((type) => type.startsWith(`${kind}/`)) ? `${kind}/*` : '*/*'
}

/** The addresses for Android, and what kind of files they are. */
function toHand(files: readonly string[]): [addresses: string[], type: string] {
  const all = files.map(savedFile)
  return [all.map(({ address }) => address), commonType(all.map(({ type }) => type))]
}

/** Gives the files to another app that the user picks from Android's own list. */
export async function share(...files: string[]): Promise<string | null> {
  if (files.length > MOST) return `Android shares at most ${MOST} files at once. Choose fewer.`
  return engine.shareFiles(...toHand(files)).then(
    () => null,
    () => `Android could not share ${files.length === 1 ? 'this file' : 'these files'}.`,
  )
}

export const GOOGLE_DRIVE = 'Google Drive'

const useDrive = create(() => ({ isThere: false }))
/** Whether the app of Google Drive is on this phone. */
export const useHasDrive = (): boolean => useDrive(({ isThere }) => isThere)
/** It can be installed or removed while Grabmux is open behind another app. */
export const lookForDrive = (): void => useDrive.setState({ isThere: backup.hasDrive() })

/** False if Google Drive did not open. */
export const openDrive = (files: readonly string[]): Promise<boolean> =>
  backup.toDrive(...toHand(files)).catch(() => false)

/** Gives the files to Google Drive, where the user chooses the account and the folder. */
export async function toDrive(...files: string[]): Promise<string | null> {
  if (files.length <= MOST) {
    // Drive would open and only then say that it cannot read them.
    if ((await savedSizes(files)).includes(null)) return FILE_GONE
    if (await openDrive(files)) return null
  }
  return share(...files)
}
