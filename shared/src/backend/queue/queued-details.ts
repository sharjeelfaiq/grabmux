import { stopReading, type KnownVideo, type Reading } from '@shared/backend/video/readings'

/** What is known about queued videos before their turn comes, by queue item. */
export class QueuedDetails {
  private readonly known = new Map<number, KnownVideo>()
  /** Those that are still being read. */
  private readonly readings = new Map<number, Reading>()
  /** Where those go that are not for the save folder from Settings. */
  readonly folders = new Map<number, string>()
  /** Those that a terminal or an AI app wants. */
  readonly fromOutside = new Set<number>()
  /** The videos that are saved without the user, and so without a sign-in. */
  readonly byItself = new Set<string>()
  /** For whom something was saved, or not, since the queue began. */
  private readonly ran = new Set<'window' | 'outside'>()

  has(id: number): boolean {
    return this.known.has(id)
  }

  find(id: number): KnownVideo | undefined {
    return this.known.get(id)
  }

  ofVideo(videoId: string): KnownVideo | undefined {
    return [...this.known.values()].find(({ details }) => details.id === videoId)
  }

  keep(id: number, video: KnownVideo): void {
    this.known.set(id, video)
  }

  /** Its turn has come. */
  begin(id: number): void {
    this.ran.add(this.fromOutside.has(id) ? 'outside' : 'window')
  }

  /** The queue has ended. Answers whether it ran only for a terminal or an AI app. */
  endRun(): boolean {
    const isQuiet = this.ran.has('outside') && !this.ran.has('window')
    this.ran.clear()
    return isQuiet
  }

  /** Each of them is needed once. */
  take(id: number): KnownVideo | undefined {
    const video = this.known.get(id)
    this.known.delete(id)
    return video
  }

  /** The queue goes on with a reading that began for the page. */
  keepReading(id: number, reading: Reading): void {
    reading.isForQueue = true
    this.readings.set(id, reading)
  }

  takeReading(id: number): Reading | undefined {
    const reading = this.readings.get(id)
    this.readings.delete(id)
    return reading
  }

  isBeingRead(id: number): boolean {
    return this.readings.has(id)
  }

  isReading(id: number, reading: Reading): boolean {
    return this.readings.get(id) === reading
  }

  forget(id: number): void {
    this.known.delete(id)
    this.folders.delete(id)
    this.fromOutside.delete(id)
    const reading = this.takeReading(id)
    if (reading) void stopReading(reading)
  }

  async close(): Promise<void> {
    await Promise.all([...this.readings.values()].map(stopReading))
  }
}
