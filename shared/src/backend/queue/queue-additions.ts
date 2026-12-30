import type {
  QueueAddLinksReply,
  QueueAddReply,
  QueueSaveReply,
  RequestInput,
  StartReply,
} from '@shared/api'
import { isDeepStrictEqual } from 'node:util'
import { DETAILS_GONE } from '@shared/facts/problems/same-words'
import { choiceOf, findPreset } from '@shared/facts/video/preset'
import { withPart } from '@shared/facts/video/quality'
import { isMusic, siteOf } from '@shared/facts/sites/sites'
import type { SubtitleChoice } from '@shared/facts/text/subtitles'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import type { DownloadChoice } from '@shared/backend/downloads/job'
import type { BackendOptions } from '@shared/backend/options'
import type { KnownVideo, Reading, Readings } from '@shared/backend/video/readings'
import { usableQuality } from '@shared/backend/video/qualities'
import type { DownloadQueue } from './download-queue'
import { newVideos, videosOfLinks } from './new-videos'
import { isInQueue } from './queue-store'
import type { QueuedDetails } from './queued-details'

/** Puts videos into the queue, whatever is known about them. */
export class QueueAdditions {
  /** The user saves this one now with one press on its link. Forgotten when it ends, waits or is paused. */
  asked: number | null = null

  constructor(
    private readonly options: Pick<BackendOptions, 'queue' | 'settings' | 'pictures' | 'kept'>,
    private readonly queue: DownloadQueue,
    private readonly readings: Readings,
    private readonly details: QueuedDetails,
    /** Also without the queue. */
    private readonly isDownloading: () => boolean,
    /** Shows the title and the picture of a video as soon as it was read. */
    private readonly whenRead: (id: number, reading: Reading) => void,
  ) {}

  /** Adds a video whose details were read, or several parts of it. */
  add({ videoId, quality, subtitles, parts, start }: RequestInput<'queue:add'>): QueueAddReply {
    const known = this.readings.find(videoId)
    if (!known) return { ok: false, message: DETAILS_GONE }
    if (known.details.isLive)
      return { ok: false, message: 'A live stream cannot wait in the queue.' }
    const { isPhoto } = known.details
    const qualities = isPhoto
      ? [{ kind: 'photo' as const }]
      : (parts?.map((part) => withPart(quality, part)) ?? [quality])
    const ids = qualities.map((one) => this.queue.add(known.details, one, subtitles))
    for (const id of ids) this.details.keep(id, known)
    void this.options.pictures.save(videoId)
    if (start) this.queue.startOnly(...ids)
    return { ok: true, queue: this.queue.state() }
  }

  /** Adds several videos of one post. Each one gets the next best quality if it lacks this one. */
  addPost({ videoIds, quality, subtitles, start }: RequestInput<'queue:add-post'>): QueueAddReply {
    const videos = videoIds.flatMap((videoId) => this.readings.find(videoId) ?? [])
    if (videos.length < videoIds.length) return { ok: false, message: DETAILS_GONE }
    this.addRead(videos, { quality, subtitles, start })
    return { ok: true, queue: this.queue.state() }
  }

  /** Adds videos whose details are known. Answers with their numbers in the queue. */
  addRead(
    videos: readonly KnownVideo[],
    {
      quality,
      subtitles,
      start,
      folder,
      isFromOutside = false,
    }: Omit<RequestInput<'queue:add-post'>, 'videoIds'> & {
      folder?: string | undefined
      /** For a terminal or an AI app. */
      isFromOutside?: boolean
    },
  ): number[] {
    const container = this.options.settings.get().defaultContainer
    const ids = videos.map((video) => {
      const id = this.queue.add(
        video.details,
        usableQuality(quality, video.details, container),
        this.subtitlesFor(video.details.id, subtitles),
      )
      this.details.keep(id, video)
      if (folder !== undefined) this.details.folders.set(id, folder)
      if (isFromOutside) this.details.fromOutside.add(id)
      void this.options.pictures.save(video.details.id)
      return id
    })
    if (start) this.queue.startOnly(...ids)
    return ids
  }

  /** Adds videos that were not read yet. */
  addLinks({ links, preset, group: name }: RequestInput<'queue:add-links'>): QueueAddLinksReply {
    const { quality, subtitles } = this.usual(preset)
    const { videos, repeated } = newVideos(videosOfLinks(links), this.queue.state().items)
    if (videos.length > 0) {
      const group = name ? this.options.queue.groups.add(name, 0) : undefined
      this.queue.addAll(this.withSubtitles(videos, subtitles), quality, group)
    }
    return { queue: this.queue.state(), added: videos.length, repeated }
  }

  /** Adds the chosen videos of a list as one group. */
  addList(input: RequestInput<'queue:add-list'>): QueueAddLinksReply {
    const ids = this.addNew(input)
    const wanted = new Set(input.videos.map(({ id }) => id)).size
    return { queue: this.queue.state(), added: ids.length, repeated: wanted - ids.length }
  }

  /** The same, and answers with their numbers in the queue. Followed lists add videos without the user. */
  addNew(input: RequestInput<'queue:add-list'>, isFollowed = false): number[] {
    const { videos } = newVideos(input.videos, this.queue.state().items)
    const [first] = videos
    if (input.keptId !== undefined) {
      const added = input.videos.map(({ id }) => id)
      this.options.kept.skip(input.keptId, added)
    }
    if (!first) return []
    const longest = Math.max(...input.videos.map(({ place }) => place))
    const digits = input.isNumbered ? `${longest}`.length : 0
    const { groups } = this.options.queue
    const { isAlbum, keptId } = input
    const group = groups.add(input.name, digits, {
      isAlbum,
      followedList: isFollowed ? keptId : undefined,
      collection: keptId === undefined ? null : this.options.kept.collection(keptId),
    })
    const ids = this.queue.addAll(this.withSubtitles(videos, input.subtitles), input.quality, group)
    // The list in the window shows this one.
    void this.options.pictures.save(first.id)
    if (input.start) this.queue.startOnly(...ids)
    return ids
  }

  /** Saves one video that may still be being read. */
  saveLink({ link }: RequestInput<'queue:save-link'>): QueueSaveReply {
    const checked = checkVideoLink(link)
    if (!checked.ok) throw new Error(checked.message)
    const { id: videoId, url } = checked
    const present = this.queue
      .state()
      .items.find((item) => item.videoId === videoId && isInQueue(item))
    if (present && (present.state === 'running' || present.isStarted)) {
      return { queue: this.queue.state(), outcome: 'present' }
    }

    const isBusy = this.isDownloading() || this.queue.isRunning
    const known = this.readings.find(videoId)
    const id =
      present?.id ??
      // The link stands in for the title until the video is read.
      this.queue.add(
        { id: videoId, title: known?.details.title ?? url },
        this.usual().quality,
        this.subtitlesFor(videoId),
      )
    const reading = this.readings.forPage(videoId)
    if (reading && !this.details.has(id)) {
      this.details.keepReading(id, reading)
      this.whenRead(id, reading)
    }
    if (!isBusy) this.asked = id
    this.queue.startOnly(id)
    return { queue: this.queue.state(), outcome: isBusy ? 'waiting' : 'started' }
  }

  /** Later a stream would be another one, so only a finished video can wait. */
  waitFor(message: string, video: KnownVideo, choice: DownloadChoice): StartReply {
    if (video.details.isLive) return { ok: false, problem: 'cannot-record', message }
    this.wait(video, choice)
    return { ok: false, problem: 'waits', message }
  }

  /** Keeps a video whose details are known until the connection costs no data. */
  wait(video: KnownVideo, { quality, subtitles }: DownloadChoice): void {
    const present = this.queue
      .state()
      .items.find(
        (item) =>
          item.state === 'waiting' &&
          item.videoId === video.details.id &&
          isDeepStrictEqual(item.quality, quality),
      )
    const id = present?.id ?? this.queue.add(video.details, quality, subtitles)
    this.details.keep(id, video)
    void this.options.pictures.save(video.details.id)
    this.queue.startOnly(id)
  }

  /** Those from Settings if nothing else was chosen. Which ones the video has is known later. */
  private subtitlesFor(
    videoId: string,
    chosen: SubtitleChoice | null = this.usual().subtitles,
  ): SubtitleChoice | undefined {
    if (!chosen || chosen.languages.length === 0 || isMusic(siteOf(videoId))) return undefined
    return { ...chosen, isUsual: true }
  }

  private withSubtitles<T extends { id: string }>(
    videos: readonly T[],
    chosen: SubtitleChoice | null | undefined,
  ) {
    return videos.map((video) => ({ ...video, subtitles: this.subtitlesFor(video.id, chosen) }))
  }

  /** What a preset or Settings say. */
  private usual(preset?: string) {
    const settings = this.options.settings.get()
    return choiceOf(settings, findPreset(settings, preset ?? settings.defaultPreset))
  }
}
