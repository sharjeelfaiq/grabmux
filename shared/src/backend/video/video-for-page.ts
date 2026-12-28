import type { Video } from '@shared/api'
import { siteOf } from '@shared/facts/sites/sites'
import { canFetchParts } from '@shared/backend/parts/cut-part'
import { bestAudio, listCompatible, listQualities, listVersions, soundsOf } from './qualities'
import type { VideoDetails } from './parse-details'
import { hasVideo } from './site-formats'
import type { SongFacts } from '@shared/backend/files/song'

/** What the page Download shows about a video. */
export function videoForPage(details: VideoDetails, usedSession: boolean): Video {
  if (!details.isLive) return describe(details, usedSession)
  // Nobody knows how long the stream will run, so the sizes are those of an hour.
  const ofAnHour = describe({ ...details, durationSeconds: 3600 }, usedSession)
  return { ...ofAnHour, durationSeconds: null, isLive: true }
}

const describe = (details: VideoDetails, usedSession: boolean): Video => ({
  ...severalSounds(details),
  ...severalVersions(details),
  id: details.id,
  title: details.title,
  channel: details.channel,
  durationSeconds: details.durationSeconds,
  // Pictures of other sites can be shown only by the site itself, so the page asks for a copy.
  thumbnailUrl: siteOf(details.id) === 'youtube' ? details.thumbnailUrl : null,
  hasPicture: details.isPhoto === true || details.formats.some(hasVideo),
  ...(details.isPhoto && { isPhoto: true as const }),
  qualities: listQualities(details),
  isPartlyProtected: details.isPartlyProtected,
  heldBack: details.isHeldBack ? (usedSession ? 'signed-in' : 'signed-out') : null,
  compatible: listCompatible(details)[0] ?? null,
  audio: bestAudio(details),
  audioM4a: bestAudio(details, 'm4a'),
  ownSounds: ownSounds(details),
  ...(details.song && { song: ofSong(details.song) }),
  subtitles: details.subtitles,
  ...(details.translations.length > 0 && { translations: details.translations }),
  chapters: details.chapters,
  ...(details.clip && { clip: { start: details.clip.start, end: details.clip.end } }),
  ...(!canFetchParts(details) && { isOnlyWhole: true as const }),
})

const ofSong = ({ title, artist, album }: SongFacts): Video['song'] => ({ title, artist, album })

function severalVersions(details: VideoDetails): Pick<Video, 'versions'> {
  const versions = listVersions(details)
  return versions.length > 0 ? { versions } : {}
}

function severalSounds(details: VideoDetails): Pick<Video, 'sounds'> {
  const sounds = soundsOf(details)
  return sounds.length > 1 ? { sounds } : {}
}

/** The formats for which nothing has to be converted. */
function ownSounds(details: VideoDetails) {
  const has = (format: 'opus' | 'aac' | 'flac') => bestAudio(details, format) ?? undefined
  return { opus: has('opus'), aac: has('aac'), flac: has('flac') }
}
