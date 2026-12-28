import type { ListVideoReply, RequestInput } from '@shared/api'
import { isAboutDevice, isAboutSite } from '@shared/facts/problems/failures'
import { linkTo } from '@shared/facts/sites/video-link'
import { stopReading, type Reading, type Readings } from '@shared/backend/video/readings'

const NOTHING = { publishedOn: null, durationSeconds: null, stop: null }

/** Reads single videos of a list for what the list did not tell, like every other video is read. */
export class ListVideos {
  private reading: Reading | undefined

  constructor(private readonly readings: Readings) {}

  async read({ id }: RequestInput<'list:read-video'>): Promise<ListVideoReply> {
    await this.close()
    const warning = this.readings.warning(id)
    if (warning) return { ...NOTHING, stop: warning }
    const reading = this.readings.start({ id, url: linkTo(id) })
    this.reading = reading
    const read = await reading.read
    if (!read) return NOTHING
    if (read.result.status === 'ok') {
      const { publishedOn, durationSeconds } = read.result.details
      return { publishedOn, durationSeconds, stop: null }
    }
    const failure = await this.readings.failure(read, reading)
    const isForAll = isAboutSite(failure.kind) || isAboutDevice(failure.kind)
    return { ...NOTHING, stop: isForAll ? failure : null }
  }

  async close(): Promise<void> {
    if (this.reading) await stopReading(this.reading)
  }
}
