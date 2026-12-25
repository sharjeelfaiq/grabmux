import type { Video } from '@shared/api'
import { siteOf } from '@shared/sites'
import {
  bestAudio,
  listCompatible,
  listQualities,
  listVersions,
  soundsOf,
} from '../video/qualities'
import type { VideoDetails } from '../video/parse-details'
import { hasVideo } from '../video/site-formats'

/** What the page Download shows about a video. */
export const videoForPage = (details: VideoDetails, usedSession: boolean): Video => ({
  ...severalSounds(details),
  ...severalVersions(details),
  id: details.id,
  title: details.title,
  channel: details.channel,
  durationSeconds: details.durationSeconds,
  // Pictures of other sites can be shown only by the site itself, so the page asks for a copy.
  thumbnailUrl: siteOf(details.id) === 'youtube' ? details.thumbnailUrl : null,
  hasPicture: details.formats.some(hasVideo),
  qualities: listQualities(details),
  isPartlyProtected: details.isPartlyProtected,
  heldBack: details.isHeldBack ? (usedSession ? 'signed-in' : 'signed-out') : null,
  compatible: listCompatible(details)[0] ?? null,
  audio: bestAudio(details),
  audioM4a: bestAudio(details, 'm4a'),
  subtitles: details.subtitles,
  ...(details.translations.length > 0 && { translations: details.translations }),
  chapters: details.chapters.length,
})

function severalVersions(details: VideoDetails): Pick<Video, 'versions'> {
  const versions = listVersions(details)
  return versions.length > 1 || versions[0]?.fits.length ? { versions } : {}
}

function severalSounds(details: VideoDetails): Pick<Video, 'sounds'> {
  const sounds = soundsOf(details)
  return sounds.length > 1 ? { sounds } : {}
}
