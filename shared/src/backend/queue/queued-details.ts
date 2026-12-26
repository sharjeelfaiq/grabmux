import { stopReading, type KnownVideo, type Reading } from '../reading/readings'

/** What is known about queued videos before their turn comes, by queue item. */
export class QueuedDetails {
  private readonly known = new Map<number, KnownVideo>()
  /** Those that are still being read. */
  private readonly readings = new Map<number, Reading>()
  /** Where those go that are not for the save folder from Settings. */
  readonly folders = new Map<number, string>()

  has(id: number): boolean {
    return this.known.has(id)
  }

  find(id: number): KnownVideo | undefined {
    return this.known.get(id)
  }

  keep(id: number, video: KnownVideo): void {
    this.known.set(id, video)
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
    const reading = this.takeReading(id)
    if (reading) void stopReading(reading)
  }

  async close(): Promise<void> {
    await Promise.all([...this.readings.values()].map(stopReading))
  }
}
