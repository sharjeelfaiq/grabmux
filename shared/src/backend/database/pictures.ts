import type { Database } from './database'

/** Every video that is still in a list of the window. */
const LISTED = 'SELECT video_id FROM downloads UNION SELECT video_id FROM queue_items'

/** Small pictures for the queue and the history, so that these lists never need YouTube. */
export class PictureStore {
  private readonly pending = new Map<string, Promise<void>>()

  constructor(
    private readonly database: Database,
    /** Null when there is no usable picture. */
    private readonly fetchPicture: (videoId: string) => Promise<Uint8Array | null>,
  ) {}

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

  /** Waits for a picture that is on its way. */
  async get(videoId: string): Promise<Uint8Array | null> {
    await this.pending.get(videoId)
    return this.read(videoId)
  }

  /** Deletes the pictures of videos that are in no list any more. */
  prune(): void {
    this.database.prepare(`DELETE FROM pictures WHERE video_id NOT IN (${LISTED})`).run()
  }

  private async fetchOnce(videoId: string): Promise<void> {
    if (this.read(videoId)) return
    const jpeg = await this.fetchPicture(videoId)
    if (!jpeg) return
    // The video may have been removed from the lists in the meantime.
    this.database
      .prepare(
        `INSERT OR REPLACE INTO pictures SELECT @videoId, @jpeg WHERE @videoId IN (${LISTED})`,
      )
      .run({ videoId, jpeg })
  }

  private read(videoId: string): Uint8Array | null {
    const row = this.database.prepare('SELECT jpeg FROM pictures WHERE video_id = ?').pluck()
    return (row.get(videoId) as Uint8Array | undefined) ?? null
  }
}
