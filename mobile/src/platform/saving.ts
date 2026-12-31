import type { RenameAnswer } from '@shared/backend/options'
import type { FolderCheck } from '@shared/backend/files/folders'
import type { DriveKind } from '@shared/messages/settings'
import { checkSpace } from '@shared/backend/downloads/space'
import { OPEN_INPUT } from '@shared/backend/engines/file-formats'
import engine from '../../modules/grabmux-engine'

/** The phone's own Downloads, where nobody has to give a permission. */
export const DOWNLOADS = 'Download/Grabmux'

const TYPES: Partial<Record<string, string>> = {
  mp4: 'video/mp4',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4a: 'audio/mp4',
  opus: 'audio/ogg',
  ogg: 'audio/ogg',
  mp3: 'audio/mpeg',
  flac: 'audio/flac',
  wav: 'audio/x-wav',
  srt: 'application/x-subrip',
  txt: 'text/plain',
  json: 'application/json',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  '3gp': 'video/3gpp',
}

const chosenFolder = (folder: string) => (folder === DOWNLOADS ? null : folder)

/** Programs cannot write to Downloads or a chosen folder, so they work in the app's own one. */
export const workBase = (_saveFolder: string): string => engine.folders().work
export const tempBase = (): string => engine.folders().work

export async function saveFolderExists(folder: string): Promise<boolean> {
  const chosen = chosenFolder(folder)
  return chosen === null || (await engine.describeFolder(chosen)) !== null
}

/** Android gives other apps no folder of Google Drive. */
export const driveOf = (_folder: string): Promise<DriveKind | null> => Promise.resolve(null)

/** How people call a save folder. */
export async function folderName(folder: string): Promise<string> {
  const chosen = chosenFolder(folder)
  if (chosen === null) return 'Downloads/Grabmux'
  const found = await engine.describeFolder(chosen)
  return found?.path ?? found?.name ?? 'the chosen folder'
}

export async function checkSaveFolder(
  folder: string,
  neededBytes: number | null,
  /** No folder that a user can choose belongs to the app itself. */
  _ownFolders?: readonly string[],
): Promise<FolderCheck> {
  const chosen = chosenFolder(folder)
  const found = chosen === null ? null : await engine.describeFolder(chosen)
  if (chosen !== null && !found) {
    return {
      ok: false,
      problem: 'folder-missing',
      message:
        'The folder you chose was not found, or Grabmux may not use it any more. Choose another folder.',
    }
  }
  const work = await checkSpace(neededBytes, () => engine.freeBytes(workBase(folder)), 'the phone')
  // A memory card has its own room, and only the finished file goes there.
  if (!work.ok || neededBytes === null || found?.freeBytes == null) return work
  const { freeBytes } = found
  const card = await checkSpace(neededBytes / 2, () => Promise.resolve(freeBytes), found.name)
  return card.ok ? work : card
}

export async function freeBytesFor(folder: string): Promise<number | null> {
  const chosen = chosenFolder(folder)
  if (chosen === null) return engine.freeBytes(workBase(folder)).catch(() => null)
  return (await engine.describeFolder(chosen))?.freeBytes ?? null
}

/** Android tells only in the list of its drives how a memory card or a stick is formatted. */
export async function takesLargeFiles(folder: string): Promise<boolean> {
  if (!folder.startsWith(STORAGE)) return true
  const [volume = ''] = decodeURIComponent(folder.slice(STORAGE.length)).split(':')
  const drives = await engine.readText('/proc/self/mounts')
  return !drives
    .split('\n')
    .map((line) => line.split(' '))
    .some(
      ([, place, format]) => place?.endsWith(`/${volume}`) && /^(vfat|msdos)$/.test(format ?? ''),
    )
}

/** Android makes it together with the first file in it. A folder can be inside another one. */
export function folderInside(folder: string, name: string): Promise<string> {
  const { address, name: outer } = splitFile(folder)
  return Promise.resolve(fileOf({ uri: address, name: outer ? `${outer}/${name}` : name }))
}

/**
 * A saved file is known by its address and its name together, because the address alone says
 * nothing to people: content://media/external/downloads/12#Title%20[id].mp4
 */
export async function moveWithoutOverwriting(
  source: string,
  folder: string,
  name: string,
  extension: string,
): Promise<string> {
  const type = TYPES[extension.slice(1).toLowerCase()] ?? 'application/octet-stream'
  const { address, name: inside } = splitFile(folder)
  const file = `${name}${extension}`
  const saved = await engine.saveVideo(source, chosenFolder(address), inside || null, file, type)
  await engine.remove(source).catch(() => undefined)
  return fileOf(saved)
}

/** The same for a file of another app, which stays as it is. */
export async function copyToFolder(
  { uri, type }: { uri: string; type: string },
  folder: string,
  title: string,
): Promise<string> {
  const ending = Object.keys(TYPES).find((one) => TYPES[one] === type) ?? type.split('/')[1]
  const saved = await engine.saveStatus(uri, chosenFolder(folder), `${title}.${ending}`, type)
  return fileOf(saved)
}

const fileOf = ({ uri, name }: { uri: string; name: string }) =>
  `${uri}#${encodeURIComponent(name)}`

const splitFile = (file: string) => {
  const [address = '', name = ''] = file.split('#')
  return { address, name: decodeURIComponent(name) }
}

/** The address for Android, and what kind of file it is. */
export function savedFile(file: string): { address: string; name: string; type: string } {
  const { address, name } = splitFile(file)
  const ending = name.split('.').at(-1)?.toLowerCase() ?? ''
  return { address, name, type: TYPES[ending] ?? 'application/octet-stream' }
}

export async function deleteSaved(file: string): Promise<void> {
  await engine.takeBack(splitFile(file).address)
}

/** The address of a file in a chosen folder is made of its name, so it can be another one then. */
export async function renameFile(
  file: string,
  savedAt: number,
  name: string,
): Promise<RenameAnswer> {
  const { address, name: before } = splitFile(file)
  const ending = /\.[^.]*$/.exec(before)?.[0] ?? ''
  const answer = await engine.renameSaved(address, savedAt, `${name}${ending}`)
  return answer.state === 'renamed' ? { file: fileOf(answer) } : answer.state
}

/** The other files in its folder whose names begin with the name of this one. */
export async function filesBeside(file: string): Promise<{ file: string; name: string }[]> {
  const found = await engine.savedBeside(splitFile(file).address, `${savedName(file)}.`)
  return found.map((one) => ({ file: fileOf(one), name: one.name }))
}

/** Reads one of them as text, but only if Grabmux saved it at this time. */
export async function readBeside(file: string, savedAt: number, most: number): Promise<string> {
  const text = await engine.readSaved(splitFile(file).address, savedAt, most)
  if (text === null) throw new Error('This is another file')
  return text
}

/** Programs cannot open the addresses of Android, so the app itself reads the file for them. */
export const openSaved = (file: string): { args: string[]; input: string } => ({
  args: OPEN_INPUT,
  input: splitFile(file).address,
})

export async function setFileDate(file: string, date: Date): Promise<void> {
  const isSet = await engine.setFileDate(splitFile(file).address, date.getTime())
  if (!isSet) throw new Error('Android keeps the day of the download')
}

export const savedName = (file: string): string => splitFile(file).name.replace(/\.[^.]*$/, '')

export const savedBytes = (file: string): Promise<number | null> =>
  engine.savedBytes(splitFile(file).address)

export const savedSizes = (files: readonly string[]): Promise<(number | null)[]> =>
  engine.savedSizes(files.map((file) => splitFile(file).address))

/** Android tells the name of a file, but not in which folder it is. */
export const placeOf = (file: string, _saveFolder: string): string => splitFile(file).name

/** What Android calls the phone's own storage. It names files there by their path. */
const STORAGE = 'content://com.android.externalstorage.documents/tree/'

export async function addressesOf(places: string[], saveFolder: string): Promise<string[]> {
  const folder = chosenFolder(saveFolder)
  if (folder === null) {
    const own = new Map((await engine.ownDownloads()).map(({ uri, name }) => [name, uri]))
    return places.map((name) => fileOf({ uri: own.get(name) ?? '', name }))
  }
  const tree = folder.startsWith(STORAGE) && decodeURIComponent(folder.slice(STORAGE.length))
  return places.map((place) => {
    const uri = tree ? `${folder}/document/${encodeURIComponent(`${tree}/${place}`)}` : ''
    return fileOf({ uri, name: place })
  })
}
