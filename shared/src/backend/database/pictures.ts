import type { Database } from './database'

/** Every video that is still in a list of the window. */
const LISTED =
  'SELECT video_id FROM downloads UNION SELECT video_id FROM queue_items UNION SELECT video_id FROM failed_downloads'

/** Enough for the rows of a list around those that the user looks at. */
const MOST_PICTURES = 60
/** A long profile has thousands of videos. */
const MOST_ADDRESSES = 5000

function remember<Value>(map: Map<string, Value>, most: number, id: string, value: Value): void {
  map.delete(id)
  map.set(id, value)
  const [oldest] = map.keys()
  if (oldest !== undefined && map.size > most) map.delete(oldest)
}

/** Small pictures for the queue and the history, so that these lists never need YouTube. */
export class PictureStore {
  private readonly pending = new Map<string, Promise<void>>()
  /** Where the pictures of the videos are that were read last. */
  private readonly addresses = new Map<string, string>()
  /** The last pictures that were fetched, also of videos in no list. */
  private readonly latest = new Map<string, Uint8Array>()

  constructor(
    private readonly database: Database,
    /** Null when there is no usable picture. */
    private readonly fetchPicture: (
      videoId: string,
      address: string | undefined,
    ) => Promise<Uint8Array | null>,
  ) {}

  /** Such an address often works only for some hours, so it is not kept for longer than the app runs. */
  know({ id, thumbnailUrl }: { id: string; thumbnailUrl: string | null }): void {
    if (thumbnailUrl) remember(this.addresses, MOST_ADDRESSES, id, thumbnailUrl)
  }

  /** Keeps the picture of a listed video. Without one the lists work just as well. */
  save(videoId: string): Promise<void> {
    const running = this.pending.get(videoId)
    if (running) return running
    const work = this.fetchOnce(videoId)
      .catch(() => undefined)
      .finally(() => this.pending.delete(videoId))
    this.pending.set(videoId, work)
    return work
  }

  /** One that came together with a video from another device. It never replaces an own one. */
  put(videoId: string, picture: Uint8Array): void {
    const jpeg = this.known(videoId) ?? picture
    remember(this.latest, MOST_PICTURES, videoId, jpeg)
    this.keep(videoId, jpeg)
  }

  /** What is here at this moment. */
  known(videoId: string): Uint8Array | null {
    return this.read(videoId) ?? this.latest.get(videoId) ?? null
  }

  /** Waits for a picture that is on its way. */
  async get(videoId: string): Promise<Uint8Array | null> {
    await this.pending.get(videoId)
    const known = this.known(videoId)
    if (known || !(this.addresses.has(videoId) || this.isOfGroup(videoId))) return known
    // The page shows a video that is in no list, or one of a playlist that was not read yet.
    await this.save(videoId)
    return this.latest.get(videoId) ?? null
  }

  /** Deletes the pictures of videos that are in no list any more. */
  prune(): void {
    this.latest.clear()
    this.database.prepare(`DELETE FROM pictures WHERE video_id NOT IN (${LISTED})`).run()
  }

  private async fetchOnce(videoId: string): Promise<void> {
    if (this.read(videoId)) return
    const jpeg =
      this.latest.get(videoId) ?? (await this.fetchPicture(videoId, this.addresses.get(videoId)))
    if (!jpeg) return
    remember(this.latest, MOST_PICTURES, videoId, jpeg)
    this.keep(videoId, jpeg)
  }

  /** The video may have been removed from the lists in the meantime. */
  private keep(videoId: string, jpeg: Uint8Array): void {
    this.database
      .prepare(
        `INSERT OR REPLACE INTO pictures SELECT @videoId, @jpeg WHERE @videoId IN (${LISTED})`,
      )
      .run({ videoId, jpeg })
  }

  /** Hundreds may wait, so each gets its picture when it is shown for the first time. */
  private isOfGroup(videoId: string): boolean {
    const row = this.database.prepare(
      'SELECT 1 FROM queue_items WHERE video_id = ? AND group_id IS NOT NULL',
    )
    return row.get(videoId) !== undefined
  }

  private read(videoId: string): Uint8Array | null {
    const row = this.database.prepare('SELECT jpeg FROM pictures WHERE video_id = ?').pluck()
    return (row.get(videoId) as Uint8Array | undefined) ?? null
  }
}
