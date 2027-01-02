import { mkdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import {
  checkSaveFolder,
  folderInside,
  freeBytesFor,
  takesLargeFiles,
  workBase,
} from '@platform/saving'
import { checkFileSize } from '@shared/backend/downloads/space'
import { fromBase64 } from '@shared/backend/common/base64'
import { freeBytesIn } from '@shared/backend/files/folders'
import { safeFolderName } from '@shared/backend/files/file-name'
import { placeFiles } from '@shared/backend/files/place-files'
import type { SendOptions } from './sending'
import type { Offered } from './wire'
import { shownTitle } from '@shared/facts/files/video-name'

const DAMAGED = 'The file arrived damaged. Send it again.'
const NOT_SAVED = 'The file could not be saved. Check the save folder in Settings.'

/** The device itself needs room too, also when the save folder is somewhere else, like on a memory card. */
export async function roomFor(saveFolder: string): Promise<number | null> {
  const own = freeBytesIn(workBase(saveFolder)).catch(() => null)
  const known = (await Promise.all([freeBytesFor(saveFolder), own])).filter((one) => one !== null)
  return known.length > 0 ? Math.min(...known) : null
}

/** What this device gets. Files wait in a folder of their own until they are complete and checked. */
export class Inbox {
  items: Offered[] = []
  /** So many bytes were free when it was opened, or null if that is not known. */
  room: number | null = null
  private folder = ''
  private opening: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly options: Pick<
      SendOptions,
      'history' | 'pictures' | 'settings' | 'texts' | 'ownFolders' | 'sumOf'
    >,
  ) {}

  /** Before any of it comes. Answers with a problem if there is no place for it. The last one counts. */
  open(items: Offered[]): Promise<string | null> {
    const opened = this.opening.then(() => this.openNow(items))
    this.opening = opened.catch(() => undefined)
    return opened
  }

  private async openNow(items: Offered[]): Promise<string | null> {
    const { saveFolder } = this.options.settings.get()
    const bytes = items.flatMap(({ files }) => files).reduce((sum, file) => sum + file.bytes, 0)
    // For a moment, a file can be there twice.
    const largest = Math.max(0, ...items.flatMap(({ files }) => files).map((file) => file.bytes))
    const check = await checkSaveFolder(saveFolder, bytes + largest, this.options.ownFolders)
    if (!check.ok) return check.message
    const fits = await checkFileSize(largest, () => takesLargeFiles(saveFolder))
    if (!fits.ok) return fits.message
    await this.empty()
    await this.removeOld()
    this.folder = this.place
    await mkdir(this.folder, { recursive: true })
    this.room = await roomFor(saveFolder)
    this.items = items
    return null
  }

  private get place(): string {
    return join(workBase(this.options.settings.get().saveFolder), '.grabmux-received')
  }

  /** Left behind if Grabmux ended while something came. */
  async removeOld(): Promise<void> {
    await rm(this.place, { recursive: true, force: true })
  }

  /** Where the other device puts this file, and how large it is in the end. */
  file(item: number, file: number): { path: string; bytes: number; title: string } | undefined {
    const coming = this.items[item]
    const about = coming?.files[file]
    if (!coming || !about) return undefined
    return {
      path: join(this.folder, `${item}-${file}`),
      bytes: about.bytes,
      title: shownTitle(coming),
    }
  }

  /** How much of it is here. */
  async bytesOf(item: number, file: number): Promise<number> {
    const { path } = this.file(item, file) ?? {}
    if (!path) return 0
    return stat(path).then(
      ({ size }) => size,
      () => 0,
    )
  }

  async drop(item: number, file: number): Promise<void> {
    const { path } = this.file(item, file) ?? {}
    if (path) await rm(path, { force: true })
  }

  /** Checks all files of an item, moves them into the save folder and adds the item to the history. */
  async finish(item: number, sums: readonly string[]): Promise<string | null> {
    const coming = this.items[item]
    if (!coming) return DAMAGED
    const { sumOf, settings, history, pictures } = this.options
    for (const [index, { bytes }] of coming.files.entries()) {
      const { path } = this.file(item, index)!
      if ((await this.bytesOf(item, index)) !== bytes || (await sumOf(path)) !== sums[index]) {
        await this.drop(item, index)
        return DAMAGED
      }
    }
    const { saveFolder } = settings.get()
    const { files, title, videoId, quality, durationSeconds, picture, description } = coming
    try {
      const folder =
        files.length > 1
          ? await folderInside(saveFolder, safeFolderName(title, saveFolder))
          : saveFolder
      const saved: { title: string; file: string }[] = []
      const ready = files.map((one, index) => ({ ...one, path: this.file(item, index)!.path }))
      await placeFiles(ready, folder, saved)
      const video = { id: videoId, title, durationSeconds }
      history.add(video, quality, saved[0]!.file, saved.length > 1 ? saved : undefined)
      if (picture) pictures.put(videoId, fromBase64(picture))
      this.keep(videoId, description)
      return null
    } catch {
      return NOT_SAVED
    }
  }

  /** What this device knows about the video stays. */
  private keep(videoId: string, description: string | undefined): void {
    const { settings, texts } = this.options
    if (!description || !settings.get().keepTexts) return
    try {
      if (!texts.description(videoId)) texts.putDescription(videoId, description)
    } catch {
      // The video is here, and that matters more.
    }
  }

  /** Whoever comes next has the same folder, so nothing may be made there any more after this. */
  async clean(): Promise<void> {
    await this.opening
    await this.empty()
  }

  private async empty(): Promise<void> {
    this.items = []
    if (this.folder) await rm(this.folder, { recursive: true, force: true }).catch(() => undefined)
    this.folder = ''
  }
}
