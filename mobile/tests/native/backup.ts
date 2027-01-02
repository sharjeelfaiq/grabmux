// Stands in for the native module that hands files to Google Drive and reads those of a backup.
import { writeFileSync } from 'node:fs'
import { phone } from './engine'

/** What a test can change about it. */
export const drive = {
  isThere: true,
  /** False for an app that does not open. */
  opens: true,
  /** What was handed over, one entry for each time. */
  got: [] as { uris: string[]; type: string }[],
  /** The lists that were written, by their addresses. */
  lists: new Map<string, string>(),
  /** What the user chooses in the picker. */
  picked: null as string[] | null,
  stops: 0,
}

/** The files of other apps, by their addresses. */
const files = new Map<string, { name: string; bytes: number | null; content: Buffer }>()

/** Puts a file into the other app and answers with its address. */
export function putIntoDrive(name: string, content: string | Buffer, tellsSize = true): string {
  const address = `content://com.google.android.apps.docs.storage/document/${files.size + 1}`
  const file = Buffer.from(content as string)
  files.set(address, { name, content: file, bytes: tellsSize ? file.length : null })
  phone.sharedTexts.set(address, file.toString())
  return address
}
export const takeOutOfDrive = (address: string): boolean => files.delete(address)

export default {
  hasDrive: () => drive.isThere,
  toDrive: async (uris: string[], type: string) => {
    if (!drive.opens) return false
    drive.got.push({ uris, type })
    return true
  },
  writeList: async (name: string, text: string) => {
    const address = `content://app.grabmux.backup/lists/${encodeURIComponent(name)}`
    drive.lists.set(address, text)
    return address
  },
  pickFiles: async () => drive.picked,
  describe: async (uris: string[]) =>
    uris.map((uri) => {
      const { name = null, bytes = null } = files.get(uri) ?? {}
      return { name, bytes }
    }),
  take: async (uri: string, to: string) => {
    const file = files.get(uri)
    if (!file) throw new Error('The file could not be opened')
    writeFileSync(to, file.content)
  },
  stop: async () => void (drive.stops += 1),
}
