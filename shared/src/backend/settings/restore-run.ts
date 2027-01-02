import { rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { deleteSaved, folderInside, saveFolderExists } from '@platform/saving'
import { countVideos } from '@shared/common/count-videos'
import { errorText } from '@shared/backend/common/error-text'
import type { HistoryStore } from '@shared/backend/database/history'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { safeFolderName } from '@shared/backend/files/file-name'
import { FAT_LIMIT } from '@shared/backend/files/folders'
import { placeFiles } from '@shared/backend/files/place-files'
import type { BackupSource } from '@shared/backend/options'
import { shownTitle } from '@shared/facts/files/video-name'
import type { Tell } from './folder-backup'
import { isMedia } from './is-media'
import type { Plan, Wish } from './restore-plan'

/** A file that is complete and checked, and waits for its place. */
interface Ready {
  path: string
  place: string
  /** Its number in the backup. */
  found: number
}

/** What was chosen, and where it is written down. */
interface Backup {
  at: (index: number) => [BackupSource, number]
  history: HistoryStore
}

interface Places {
  ffprobe: string
  /** For files that are not checked yet. */
  folder: string
  saveFolder: string
  /** The drive takes files over 4 GB. */
  takesAll: boolean
}

/** One restore, from the first video to the last one. */
export class RestoreRun {
  /** Where the files of the backup are now, because two entries can have the same one. */
  private readonly brought = new Map<number, string>()
  private bytes = 0
  private readonly count = { copied: 0, refused: 0, unread: 0, tooLarge: 0 }

  constructor(
    private readonly backup: Backup,
    private readonly places: Places,
    private readonly signal: AbortSignal,
    private readonly tell: Tell,
  ) {}

  async bring(videos: { plan: Plan; id: number | undefined }[]): Promise<string | null> {
    for (const [done, { plan, id }] of videos.entries()) {
      if (this.signal.aborted) return null
      this.tell({ step: 'copying', title: shownTitle(plan.entry.video), done })
      try {
        const ready = await this.fetch(plan.wishes)
        if (this.signal.aborted) return null
        if (id !== undefined && ready.some(Boolean)) await this.place(plan, id, ready)
      } catch (error) {
        if (this.signal.aborted) return null
        const problem = await this.endOf(error, videos.length)
        if (problem) return problem
        this.count.unread++
      }
      this.tell({ done: done + 1, bytes: this.bytes, ...this.count })
    }
    return null
  }

  /** What ends the whole restore, or null if the next video can still come. */
  private async endOf(error: unknown, all: number): Promise<string | null> {
    const so = `${this.count.copied} of ${countVideos(all)} ${all === 1 ? 'was' : 'were'} restored.`
    if (error instanceof SourceGone) {
      return `The backup cannot be read any more. ${so} Make it available, then restore again to go on.`
    }
    if (classifyFailure(errorText(error)) === 'disk-full') {
      return `The drive of the save folder is full. ${so} Free some space, then restore again to go on.`
    }
    if (!(await saveFolderExists(this.places.saveFolder))) {
      return `The save folder was not found any more. ${so} Make it available, then restore again to go on.`
    }
    return null
  }

  /** Copies the files of one video and checks them. Undefined for one that does not come. */
  private async fetch(wishes: Plan['wishes']): Promise<(Ready | undefined)[]> {
    const ready: (Ready | undefined)[] = []
    for (const [index, wish] of wishes.entries()) {
      if (this.signal.aborted) break
      ready[index] = wish
        ? await this.fetchOne(wish, join(this.places.folder, `${index}`), ready)
        : undefined
    }
    return Array.from(wishes, (_, index) => ready[index])
  }

  private async fetchOne(
    { place, found, sizes }: Wish,
    path: string,
    before: readonly (Ready | undefined)[],
  ): Promise<Ready | undefined> {
    const { ffprobe, takesAll } = this.places
    let reason: 'refused' | 'unread' | 'tooLarge' = 'unread'
    for (const file of found) {
      if (this.signal.aborted) return undefined
      // A list can name one file a thousand times, and that must not fill the drive.
      const isKnown = this.brought.has(file) || before.some((one) => one?.found === file)
      if (isKnown) return { path: '', place, found: file }
      const [source, index] = this.backup.at(file)
      const known = source.files[index]!.bytes ?? sizes[0] ?? 0
      if (!takesAll && known > FAT_LIMIT) {
        reason = 'tooLarge'
        continue
      }
      try {
        await rm(path, { force: true })
        await source.copy(index, path, this.signal)
      } catch (error) {
        if (this.signal.aborted || classifyFailure(errorText(error)) === 'disk-full') throw error
        if (!(await source.isThere())) throw new SourceGone()
        continue
      }
      const { size } = await stat(path)
      if (size === 0 || (sizes.length > 0 && !sizes.includes(size))) continue
      this.bytes += size
      if (await isMedia(ffprobe, path, place, this.signal)) return { path, place, found: file }
      reason = 'refused'
    }
    if (!this.signal.aborted) this.count[reason]++
    return undefined
  }

  /** Puts them into the save folder and writes that down. If one of the two fails, neither is done. */
  private async place(plan: Plan, id: number, ready: (Ready | undefined)[]): Promise<void> {
    const { places, video } = plan.entry
    const title = shownTitle(video)
    const media = places.filter(({ length }) => length > 0).length
    const placed: { title: string; file: string }[] = []
    const addresses: (string | undefined)[] = []
    try {
      for (const one of ready) {
        if (one && !this.brought.has(one.found)) {
          const folder = await this.folderOf(one.place, media > 1 ? title : null)
          const name = one.place.split('/').at(-1)!
          await placeFiles([{ path: one.path, name, title }], folder, placed)
          this.brought.set(one.found, placed.at(-1)!.file)
        }
        addresses.push(one && this.brought.get(one.found))
      }
      const isWhole = places.every(({ length }, index) => length === 0 || addresses[index])
      // False if the user has removed the entry meanwhile.
      if (!this.backup.history.restored(id, addresses, isWhole)) {
        return await this.takeBack(placed)
      }
    } catch (error) {
      await this.takeBack(placed)
      throw error
    }
    this.count.copied++
  }

  private async takeBack(placed: readonly { file: string }[]): Promise<void> {
    const files = new Set(placed.map(({ file }) => file))
    for (const [found, file] of this.brought) if (files.has(file)) this.brought.delete(found)
    for (const file of files) await deleteSaved(file).catch(() => undefined)
  }

  /** The folders of the backup, below the save folder. The files of a split video get one of their own. */
  private async folderOf(place: string, title: string | null): Promise<string> {
    const { saveFolder } = this.places
    const names = place.split('/').slice(0, -1)
    if (names.length === 0 && title !== null) names.push(title)
    let folder = saveFolder
    for (const name of names) folder = await folderInside(folder, safeFolderName(name, folder))
    return folder
  }
}

class SourceGone extends Error {}
