import { z } from 'zod'
import { FAVOURITES } from '@shared/messages/collections'
import { placeSchema } from '@shared/messages/saved-videos'
import type { QualityChoice } from '@shared/facts/video/quality'
import { withoutName } from '@shared/facts/files/video-name'
import { fileCutsSchema, type FileCuts } from '@shared/facts/parts/place-in-file'
import { CollectionStore, collectionsColumn } from './collections'
import type { Database } from './database'
import { keepBackedUp, keepRestored } from './restored-files'
import { piecesColumn, videoColumns, videoRowReader, type Pieces } from './video-rows'
import { clearGoodCopies } from './good-copies'
import { letGoOfCopy } from './migrate'
import { forgetRemembered, remember, remembered, type RememberedVideo } from './remembered'
import { putBack, takeOut, type RemovedRow, type Which } from './removed-rows'

/** What cannot be read is missing. */
const jsonColumn = <T>(schema: z.ZodType<T>) =>
  z
    .string()
    .nullable()
    .transform((text) => {
      try {
        return text === null ? undefined : schema.parse(JSON.parse(text))
      } catch {
        return undefined
      }
    })

type Place = z.infer<typeof placeSchema>

const rowSchema = z.object({
  ...videoColumns,
  file_path: z.string(),
  finished_at: z.string().transform((text) => Date.parse(text)),
  duration_seconds: z.number().nullable(),
  is_copied: z.number(),
  restored_at: z.number().nullable(),
  backed_up_at: z.number().nullable(),
  collections: collectionsColumn,
  place: jsonColumn(placeSchema),
  cuts: jsonColumn(fileCutsSchema),
  files: piecesColumn,
})

interface SavedVideo {
  id: number
  videoId: string
  title: string
  quality: QualityChoice
  file: string
  /** In milliseconds. */
  finishedAt: number
  /** When its files came here, which is later if a backup brought them back. A newer file is not Grabmux's own. */
  savedAt: number
  /** Null for videos from before this was kept. */
  durationSeconds: number | null
  /** Those of its chapters, if it was split. */
  files?: Pieces
  /** It came with the history of another device. */
  isCopied: boolean
  isBackedUp: boolean
  /** The numbers of its collections. */
  collections: number[]
  /** Where the user stopped listening to a long recording. It stays on this device. */
  place?: Place | undefined
  /** Which pieces of the video each file has. Older ones do not say it. */
  cuts?: FileCuts | undefined
}

/** The same video, saved in the same way at the same time. */
export const keyOf = ({
  videoId,
  finishedAt,
  quality,
}: Pick<SavedVideo, 'videoId' | 'finishedAt' | 'quality'>) =>
  // The user may have changed its name on one of the devices.
  JSON.stringify([videoId, finishedAt, withoutName(quality)])

/** The same video in the same quality, whenever it was saved. */
const kindOf = ({ videoId, quality }: Pick<SavedVideo, 'videoId' | 'quality'>) =>
  JSON.stringify([videoId, withoutName(quality)])

/** Two recordings of one stream differ only in their length, and devices round it in their own way. */
const LENGTHS_DIFFER = 2

interface NewVideo {
  id: string
  title: string
  durationSeconds: number | null
  channel?: string | null
  channelLink?: string | null
}

const channelSchema = z.object({ name: z.string(), link: z.string(), videos: z.number() })

/** The list of saved videos. It never touches the videos themselves. */
export class HistoryStore {
  private readonly read = videoRowReader(rowSchema)
  readonly collections: CollectionStore
  /** Those that could not be written, because the drive was full. */
  private waiting: (() => void)[] = []

  constructor(private readonly database: Database) {
    this.collections = new CollectionStore(database)
  }

  /** Tries it again each time somebody looks at the list. */
  addLater(add: () => void): void {
    this.waiting.push(add)
  }

  private addWaiting(): void {
    for (const add of this.waiting.splice(0)) {
      try {
        add()
      } catch {
        this.waiting.push(add)
      }
    }
  }

  /** The newest one first. */
  list(): SavedVideo[] {
    this.addWaiting()
    const rows = this.database
      .prepare('SELECT * FROM downloads ORDER BY finished_at DESC, id DESC')
      .all()
    const known = new Set([FAVOURITES.id, ...this.collections.list().map(({ id }) => id)])
    return this.read(rows).map(
      ({
        file_path: file,
        finished_at: finishedAt,
        duration_seconds: durationSeconds,
        is_copied: isCopied,
        restored_at: restoredAt,
        backed_up_at: backedUpAt,
        collections,
        ...item
      }) => ({
        ...item,
        savedAt: restoredAt ?? finishedAt,
        isBackedUp: backedUpAt !== null,
        file,
        finishedAt,
        durationSeconds,
        isCopied: isCopied === 1,
        collections: collections.filter((id) => known.has(id)),
      }),
    )
  }

  /** Answers with its number. */
  add(
    video: NewVideo,
    quality: QualityChoice,
    file: string,
    files?: Pieces,
    finishedAt = new Date(),
    cuts?: FileCuts,
  ): number {
    const { lastInsertRowid } = this.database
      .prepare(
        `INSERT INTO downloads (video_id, title, quality, file_path, finished_at, duration_seconds, files, channel, channel_link, cuts)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        video.id,
        video.title,
        JSON.stringify(quality),
        file,
        finishedAt.toISOString(),
        video.durationSeconds,
        files ? JSON.stringify(files) : null,
        video.channel ?? null,
        video.channelLink ?? null,
        cuts ? JSON.stringify(cuts) : null,
      )
    return Number(lastInsertRowid)
  }

  get count(): number {
    return this.database.prepare('SELECT count(*) FROM downloads').pluck().get() as number
  }

  /** From which channels videos were saved, and how many. The one with the newest video is the first. */
  channels(): z.infer<typeof channelSchema>[] {
    const rows = this.database
      .prepare(
        `SELECT max(channel) AS name, channel_link AS link, count(DISTINCT video_id) AS videos
         FROM downloads WHERE channel IS NOT NULL AND channel_link IS NOT NULL
         GROUP BY channel_link ORDER BY max(finished_at) DESC`,
      )
      .all()
    return z.array(channelSchema).parse(rows)
  }

  /** The user calls it something else now, which is a part of its quality. */
  rename(id: number, { quality, file, files }: Pick<SavedVideo, 'quality' | 'file' | 'files'>) {
    this.database
      .prepare('UPDATE downloads SET quality = ?, file_path = ?, files = ? WHERE id = ?')
      .run(JSON.stringify(quality), file, files ? JSON.stringify(files) : null, id)
  }

  setPlace(id: number, place: Place | null): void {
    this.database
      .prepare('UPDATE downloads SET place = ? WHERE id = ?')
      .run(place && JSON.stringify(place), id)
  }

  /** Those from another device that this list does not have. */
  newOnes<T extends Parameters<typeof keyOf>[0]>(videos: T[]): T[] {
    const known = new Set(this.list().map(keyOf))
    return videos.filter((video) => {
      const key = keyOf(video)
      return !known.has(key) && known.add(key)
    })
  }

  /** The numbers that these have here. Undefined for one that this list does not have. */
  numbersOf(videos: Parameters<typeof keyOf>[0][]): (number | undefined)[] {
    const numbers = new Map(this.list().map((video) => [keyOf(video), video.id]))
    return videos.map((video) => numbers.get(keyOf(video)))
  }

  /** For each of these, the entries that are the same video here, also if it was downloaded again. */
  alike(videos: Pick<SavedVideo, 'videoId' | 'quality' | 'durationSeconds'>[]): SavedVideo[][] {
    const same = new Map<string, SavedVideo[]>()
    for (const video of this.list()) {
      const key = kindOf(video)
      same.set(key, [...(same.get(key) ?? []), video])
    }
    return videos.map((video) =>
      (same.get(kindOf(video)) ?? []).filter(
        ({ durationSeconds: length }) =>
          length === null ||
          video.durationSeconds === null ||
          Math.abs(length - video.durationSeconds) <= LENGTHS_DIFFER,
      ),
    )
  }

  /** A backup has brought files of an entry back, see keepRestored. */
  restored(id: number, placed: readonly (string | undefined)[], isWhole: boolean): boolean {
    return keepRestored(this.database, id, placed, isWhole)
  }

  /** The files of these are in a backup now, as far as Grabmux can know it. */
  backedUp(ids: readonly number[]): void {
    keepBackedUp(this.database, ids)
  }

  /** Adds all of them or none. Answers with their numbers. */
  addFromCopy(
    videos: Omit<
      SavedVideo,
      'id' | 'isCopied' | 'isBackedUp' | 'savedAt' | 'collections' | 'place'
    >[],
    taken: RememberedVideo[],
  ): number[] {
    const rowOf = ({ videoId, quality, file, finishedAt }: RememberedVideo) => ({
      video_id: videoId,
      quality: JSON.stringify(quality),
      file_path: file,
      // The clock of the other device can be wrong.
      finished_at: new Date(Math.min(finishedAt, Date.now())).toISOString(),
    })
    let ids: number[] = []
    this.database.transaction(() => {
      ids = videos.map((video) =>
        putBack(this.database, 'downloads', {
          ...rowOf(video),
          title: video.title,
          duration_seconds: video.durationSeconds,
          files: video.files ? JSON.stringify(video.files) : null,
          cuts: video.cuts ? JSON.stringify(video.cuts) : null,
          is_copied: 1,
        }),
      )
      remember(
        this.database,
        taken.map((video) => ({ id: 0, ...rowOf(video) })),
      )
    })()
    return ids
  }

  /** Without a number, all of them. That they were saved is still known, see remembered. */
  remove(which?: Which): RemovedRow[] {
    let rows: RemovedRow[] = []
    this.database.transaction(() => {
      rows = takeOut(this.database, 'downloads', which)
      remember(this.database, rows)
    })()
    letGoOfCopy(this.database)
    if (which === undefined) {
      this.waiting = []
      clearGoodCopies(this.database)
      // Their titles and files are a history too.
      this.database.prepare("DELETE FROM settings WHERE key IN ('aiSaves', 'aiDeeds')").run()
    }
    return rows
  }

  /** Saved videos that the list does not show any more, the newest one first. */
  remembered(): RememberedVideo[] {
    return remembered(this.database)
  }

  forgetRemembered(): void {
    forgetRemembered(this.database)
    letGoOfCopy(this.database)
    clearGoodCopies(this.database)
  }

  /** Each one comes back to its place, which is the time when it was saved. */
  restore(rows: readonly RemovedRow[]): void {
    this.database.transaction(() => {
      for (const row of rows) putBack(this.database, 'downloads', row)
    })()
  }
}
