import type { Video } from '@shared/api'
import { bestAudio, listCompatible, listQualities } from '../video/qualities'
import type { VideoDetails } from '../video/read-details'

/** What the page Download shows about a video. */
export const videoForPage = (details: VideoDetails, usedSession: boolean): Video => ({
  id: details.id,
  title: details.title,
  channel: details.channel,
  durationSeconds: details.durationSeconds,
  thumbnailUrl: details.thumbnailUrl,
  qualities: listQualities(details),
  isPartlyProtected: details.isPartlyProtected,
  heldBack: details.isHeldBack ? (usedSession ? 'signed-in' : 'signed-out') : null,
  compatible: listCompatible(details)[0] ?? null,
  audio: bestAudio(details),
  audioM4a: bestAudio(details, 'm4a'),
  subtitles: details.subtitles,
})
