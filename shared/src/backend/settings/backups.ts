import { addressesOf, placeOf, savedSizes } from '@platform/saving'
import { SYSTEM } from '@platform/system'
import {
  FAVOURITES,
  type BackupAddReply,
  type BackupOpenReply,
  type BackupSaveReply,
  type RequestInput,
} from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import type { BackendOptions, PickedText } from '@shared/backend/options'
import { endHints } from '@shared/backend/guide/guide-state'
import { isSafeName, isSafePart } from '@shared/backend/send/safe-name'
import { addTexts, newTexts, textsForCopy } from './copied-texts'
import { readBackup, writeBackup, type Backup } from './backup-file'

/** A copy of the longest history has a few megabytes, and any file can be chosen. */
const MOST_BYTES = 32 * 1024 * 1024

type BackupOptions = Pick<
  BackendOptions,
  'settings' | 'history' | 'texts' | 'saveText' | 'pickText'
>

/** Moves the history and the settings to another device, in a file that the user keeps. */
export class Backups {
  /** The one that the user was asked about. */
  private opened: Backup | null = null

  constructor(private readonly options: BackupOptions) {}

  async save({ withTexts }: RequestInput<'backup:save'>): Promise<BackupSaveReply> {
    const { settings: store, history: list, saveText } = this.options
    const settings = store.get()
    const collections = list.collections.list()
    const namesOf = (ids: number[]) =>
      collections.flatMap(({ id, name }) => (ids.includes(id) ? name : []))
    const inFolder = (file: string) => placeOf(file, settings.saveFolder)
    const history = list.list().map(({ videoId, title, quality, finishedAt, ...item }) => ({
      ...{ videoId, title, quality, finishedAt, durationSeconds: item.durationSeconds },
      place: inFolder(item.file),
      ...(item.files && {
        files: item.files.map(({ title, file }) => ({ title, place: inFolder(file) })),
      }),
      ...(item.collections.length > 0 && { collections: namesOf(item.collections) }),
      ...(item.collections.includes(FAVOURITES.id) && { isFavourite: true as const }),
      cuts: item.cuts,
    }))
    const remembered = list
      .remembered()
      .map(({ file, ...video }) => ({ ...video, place: inFolder(file) }))
    const madeAt = Date.now()
    const text = await writeBackup({
      ...{ madeAt, system: SYSTEM, settings, history, remembered },
      collections: collections.map(({ name }) => name),
      endedHints: store.guide.ended,
      ...(withTexts ? textsForCopy(this.options.texts) : { texts: [], descriptions: [] }),
    })
    const day = new Date(madeAt).toISOString().slice(0, 10)
    try {
      const isSaved = await saveText(`${APP_NAME} copy ${day}.json`, text)
      return isSaved ? { status: 'ok', videos: history.length } : { status: 'closed' }
    } catch {
      const message = `${SYSTEM} could not save the copy there. Choose another place.`
      return { status: 'failed', message }
    }
  }

  /** Changes nothing yet, except that hints which were answered there do not come here again. */
  async open(): Promise<BackupOpenReply> {
    this.opened = null
    let file: PickedText | null
    try {
      file = await this.options.pickText('json', MOST_BYTES)
    } catch {
      return { status: 'refused', message: 'The file could not be read. Nothing was changed.' }
    }
    if (!file) return { status: 'closed' }
    const backup = await readBackup(file.text)
    if (typeof backup === 'string') return { status: 'refused', message: backup }
    this.opened = backup
    endHints(this.options.settings, backup.endedHints)
    const { madeAt, system, history, settings, collections } = backup
    const known = history.length - this.options.history.newOnes(history).length
    const listed = new Set([...this.options.history.list(), ...history].map((one) => one.videoId))
    return {
      ...{ status: 'ok', madeAt, system, videos: history.length, known, settings },
      collections: collections.length,
      texts: newTexts(this.options.texts, backup, listed).videos,
    }
  }

  async addVideos(): Promise<BackupAddReply> {
    const { opened } = this
    this.opened = null
    if (!opened) return { added: 0, missing: 0, texts: 0 }
    const { history } = this.options
    const fresh = history.newOnes(opened.history)
    const places = [
      ...fresh.flatMap(({ files, place }) => files ?? [{ place }]),
      ...opened.remembered,
    ]
    const { fileFor, isThere } = await this.look(places.map(({ place }) => place))
    const videos = fresh.map(({ place, files: pieces, ...video }) => {
      const files = pieces?.map((one) => ({ title: one.title, file: fileFor(one.place) }))
      return { ...video, file: files?.[0]?.file ?? fileFor(place), files }
    })
    history.addFromCopy(
      videos,
      opened.remembered.map(({ place, ...video }) => ({ ...video, file: fileFor(place) })),
    )
    this.sort(opened)
    const isMissing = ({ place, files }: Backup['history'][number]) =>
      !(files ?? [{ place }]).some((one) => isThere(one.place))
    const saved = new Set(history.list().map(({ videoId }) => videoId))
    const texts = await addTexts(this.options.texts, opened, saved)
    return { added: fresh.length, missing: fresh.filter(isMissing).length, texts }
  }

  /** Also the videos that were in the history already. */
  private sort({ history: videos, collections: names }: Backup): void {
    const { history } = this.options
    const numbers = history.numbersOf(videos)
    const those = (isWanted: (video: Backup['history'][number]) => boolean | undefined) =>
      videos.flatMap((video, index) => (isWanted(video) ? (numbers[index] ?? []) : []))
    for (const name of names) {
      const wanted = those(({ collections }) => collections?.includes(name))
      history.collections.change({ do: 'add', name, videos: wanted })
    }
    history.collections.put(
      FAVOURITES.id,
      those(({ isFavourite }) => isFavourite),
    )
  }

  /**
   * Anyone can have made the file, so nothing outside the save folder is looked for, and nothing but
   * videos, sounds and pictures. One that is missing gets the place where it would be.
   */
  private async look(places: string[]) {
    const wanted = [...new Set(places.filter(isSafe).flatMap((place) => [place, nameOf(place)]))]
    const addresses = await addressesOf(wanted, this.options.settings.get().saveFolder)
    const sizes = await savedSizes(addresses)
    const files = new Map(wanted.map((place, index) => [place, addresses[index] ?? '']))
    const there = new Set(wanted.filter((_, index) => (sizes[index] ?? null) !== null))
    // The other device can have had it in a folder of its own.
    const found = (place: string) => [place, nameOf(place)].find((one) => there.has(one))
    return {
      fileFor: (place: string) => files.get(found(place) ?? place) ?? '',
      isThere: (place: string) => found(place) !== undefined,
    }
  }
}

const nameOf = (place: string): string => place.split('/').at(-1) ?? place

const isSafe = (place: string): boolean => {
  const parts = place.split('/')
  return parts.length <= 6 && parts.every(isSafePart) && isSafeName(nameOf(place))
}
