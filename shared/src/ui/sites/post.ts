import type { Post, Video } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { isStory, isUntested, partOf } from '@shared/facts/sites/sites'

/** Like "3 videos and 1 photo". Only a story has photos that are saved. */
export function countItems(items: readonly Pick<Video, 'isPhoto'>[]): string {
  const photos = items.filter(({ isPhoto }) => isPhoto).length
  const videos = items.length - photos
  return [
    (videos > 0 || photos === 0) && countVideos(videos),
    photos > 0 && (photos === 1 ? '1 photo' : `${photos} photos`),
  ]
    .filter((text) => text !== false)
    .join(' and ')
}

/** Above the list of the videos in a post. */
export const postTitle = ({ videos }: Post): string =>
  `${countItems(videos)} ${isPage(videos) ? 'on' : 'in'} this ${nameOf(videos)}`

const isPage = ([first]: Video[]): boolean => first !== undefined && isUntested(first.id)
function nameOf(videos: Video[]): string {
  if (isPage(videos)) return 'page'
  const [first] = videos
  return !first || !isStory(first.id) ? 'post' : partOf(first.id) ? 'highlight' : 'story'
}

/** What else there is. Null when that is nothing. */
export const restText = ({ photos, videos, hasMore }: Post): string | null =>
  photos === 0
    ? hasMore
      ? `The page has more videos. Grabmux shows only the first ${videos.length}.`
      : null
    : photos === 1
      ? `The ${nameOf(videos)} also has 1 photo. Grabmux saves only videos.`
      : `The ${nameOf(videos)} also has ${photos} photos. Grabmux saves only videos.`

const sum = (sizes: (number | null | undefined)[]): number | null =>
  sizes.reduce<number | null>((all, size) => (all === null || size == null ? null : all + size), 0)

/**
 * The videos of a post get one quality together, so the choices show the size of all of them. Photos
 * have no quality, so they count only when there is nothing else.
 */
export function asOne(all: readonly Video[]): Video {
  const moving = all.filter(({ isPhoto }) => !isPhoto)
  const videos = moving.length > 0 ? moving : all.slice(0, 1)
  const [first] = videos as [Video, ...Video[]]
  if (videos.length === 1) return first
  // These can be chosen only for one video.
  const base = { ...first, chapters: [] }
  delete base.versions
  delete base.sounds
  const sizes = videos.flatMap(({ qualities }) => qualities)
  const resolutions = [...new Set(sizes.map(({ resolution }) => resolution))].sort((a, b) => b - a)
  const sound = (of: (video: Video) => Video['audio']) => {
    const sounds = videos.map(of)
    return sounds.includes(null)
      ? null
      : { estimatedBytes: sum(sounds.map((one) => one?.estimatedBytes)) }
  }
  const compatible = videos.map((video) => video.compatible)
  const best = compatible.reduce((a, b) => ((b?.resolution ?? 0) > (a?.resolution ?? 0) ? b : a))
  return {
    ...base,
    hasPicture: videos.some(({ hasPicture }) => hasPicture),
    isPartlyProtected: videos.some(({ isPartlyProtected }) => isPartlyProtected),
    qualities: resolutions.map((resolution) => ({
      resolution,
      label: sizes.find((one) => one.resolution === resolution)!.label,
      // A video without this one is saved with its next lower one.
      estimatedBytes: sum(
        videos.map(
          ({ qualities }) =>
            (qualities.find((one) => one.resolution <= resolution) ?? qualities.at(-1))
              ?.estimatedBytes,
        ),
      ),
    })),
    compatible: best && {
      ...best,
      estimatedBytes: sum(compatible.map((one) => one?.estimatedBytes)),
    },
    audio: sound(({ audio }) => audio),
    audioM4a: sound(({ audioM4a }) => audioM4a),
    subtitles: [],
  }
}
