import type { UnfinishedList, Video } from '@shared/api'
import { readListLink } from '@shared/facts/lists/list-link'
import type { RecordingLimit } from '@shared/facts/live/recording-limit'
import type { Choices } from '@shared/ui/video/choices'
import { useIsDownloading } from '@shared/ui/downloads/running-now'
import { useVideoStore } from '@shared/ui/video/video-store'
import { words } from '@shared/ui/common/words'

const LIMITS: { value: string; label: string; limit: RecordingLimit | null }[] = [
  { value: '', label: 'When the stream ends', limit: null },
  { value: '30-min', label: 'After 30 minutes', limit: { minutes: 30 } },
  ...[1, 2, 3, 6, 12].map((hours) => ({
    value: `${hours}-h`,
    label: hours === 1 ? 'After 1 hour' : `After ${hours} hours`,
    limit: { minutes: hours * 60 },
  })),
  ...[1, 5, 10, 50].map((size) => ({
    value: `${size}-gb`,
    label: `At ${size} GB`,
    limit: { megabytes: size * 1024 },
  })),
]

/** What the page says and offers in place of the parts and subtitles of a finished video. */
export function useLiveChoices({ limit, chooseLimit }: Choices) {
  const { link, changeLink } = useVideoStore()
  const isBusy = useIsDownloading()
  const list = readListLink(link)
  const isSame = (one: RecordingLimit | null) => JSON.stringify(one) === JSON.stringify(limit)
  return {
    note: `This stream is running now. Grabmux records it from the moment you press the button.${words.whileRecording}`,
    stops: {
      label: 'Stop by itself',
      options: LIMITS.map(({ value, label }) => ({ value, label })),
      value: LIMITS.find((one) => isSame(one.limit))?.value ?? '',
      choose: (value: string) =>
        chooseLimit(LIMITS.find((one) => one.value === value)?.limit ?? null),
    },
    busy: isBusy ? 'You can record it when the current download has ended.' : null,
    /** The page of a channel opens its stream while that runs, so its list needs a way of its own. */
    showVideos: list ? () => changeLink(list.url, true) : null,
  }
}

/** A recording that was left behind, as far as it is still known. */
export const videoOfRecording = ({ videoId, title }: UnfinishedList[number]): Video => ({
  ...{ id: videoId, title, channel: null, durationSeconds: null, thumbnailUrl: null },
  ...{ hasPicture: true, qualities: [], isPartlyProtected: false, heldBack: null },
  ...{ compatible: null, audio: null, audioM4a: null, subtitles: [], chapters: [] },
  isLive: true,
})
