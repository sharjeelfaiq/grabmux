import { sizeProblem, versionFor } from '@shared/facts/video/choose-version'
import type { Version } from '@shared/facts/video/picture'
import {
  CONTAINER_NAMES,
  isVideoChoice,
  missingResolutionMessage,
  nearestResolution,
  withPicture,
  type Container,
  type QualityChoice,
} from '@shared/facts/video/quality'
import { madeSoundOf, type MadeFormat, type MadeSound } from '@shared/facts/files/sound-format'
import {
  languagesText,
  usualSound,
  wantedSounds,
  type SoundTrack,
} from '@shared/facts/video/sound-languages'

export interface DownloadSettings {
  /** yt-dlp options that pick the streams and the file type. */
  args: string[]
  /** File type of the finished file, or null to keep the original one. */
  container: Container | null
  expects: { video: boolean; audio: boolean }
  /** The sound is taken out of a file that also has a picture. */
  takesSoundOut?: boolean
  /** The finished sound becomes this. */
  makes?: MadeSound
  /** The languages of the sound, in the order of the file. */
  sounds?: SoundTrack[]
  /** The video does not have all the languages that were chosen. */
  lacksSound?: boolean
  /** A wish for the picture or the file type could not be met. */
  lacksPicture?: boolean
  /** The largest size of the file, in megabytes. */
  maxMb?: number
  /** Set when the file will differ from what the user asked for. */
  message?: string
}

const BEST = ['-f', 'bv*+ba/b']
// Merging and remuxing copy the streams. Nothing is re-encoded.
const saveAs = (container: Container) => [
  ...['--merge-output-format', container],
  ...['--remux-video', container],
]

/** What is known about the streams of a video. */
interface Streams {
  isInside: boolean
  isCertain: boolean
  /** The languages of the video, as far as its site names them. */
  tracks?: SoundTrack[]
  /** The pictures of the video, best first. */
  versions?: Version[]
  /** The name of the smallest sound. */
  smallSound?: string
}

/** An exact cut makes the picture again, and that would spoil the colours of HDR. */
function withoutHdr(choice: QualityChoice, { versions = [] }: Streams): QualityChoice {
  if (!choice.part?.isExact || (choice.kind !== 'best' && choice.kind !== 'resolution')) {
    return choice
  }
  const { picture } = choice
  const hasOther = versions.some(({ isHdr }) => isHdr) && versions.some(({ isHdr }) => !isHdr)
  return hasOther && !picture?.version ? withPicture(choice, { ...picture, noHdr: true }) : choice
}

/** Turns a quality choice into yt-dlp options. */
export function downloadSettings(
  wanted: QualityChoice,
  availableResolutions: readonly number[],
  streams: Streams = { isInside: false, isCertain: true },
): DownloadSettings {
  const choice = withoutHdr(wanted, streams)
  const { tracks = [] } = streams
  const { found, missing } = wantedSounds(tracks, choice.sounds ?? [])
  const chosen = choice.kind === 'audio' ? found.slice(0, 1) : found
  const usual = tracks.length > 1 ? usualSound(tracks) : undefined
  const inFile = chosen.length > 0 ? chosen : usual ? [usual] : []
  const settings = {
    ...settingsFor(choice, availableResolutions, streams, chosen),
    ...pictureSettings(choice, streams, chosen),
  }
  const messages = [settings.message, missing.length > 0 && missingSound(missing, chosen)]
  const message = messages.filter(Boolean).join(' ')
  return {
    ...settings,
    ...(inFile.length > 0 && { sounds: inFile }),
    ...(missing.length > 0 && { lacksSound: true }),
    ...(message && { message }),
  }
}

const missingSound = (missing: string[], chosen: SoundTrack[]) =>
  `This video has no ${languagesText(missing)} sound. ${chosen.length > 0 ? 'Grabmux will save the other languages.' : 'Grabmux will save it with its usual sound.'}`

const AAC = "[acodec~='^(mp4a|aac)']"
/** Which sound fits into these without conversion. */
const SOUND_FOR: Partial<Record<Container, string>> = {
  webm: "[acodec~='^(opus|vorbis)']",
  mov: AAC,
}

/** For wishes that yt-dlp would not follow by itself, the one picture that meets them is named. */
function pictureSettings(
  choice: QualityChoice,
  { versions = [], isCertain, smallSound }: Streams,
  chosen: SoundTrack[],
): Partial<DownloadSettings> | undefined {
  if (!isVideoChoice(choice)) return undefined
  const { maxMb } = choice
  const isCompatible = choice.kind === 'compatible'
  const wanted = isCompatible ? 'mp4' : (choice.container ?? 'mkv')
  const isUsual = wanted === 'mp4' || wanted === 'mkv'
  const hasWish = maxMb !== undefined || (!isCompatible && choice.picture)
  if (!hasWish && isUsual) return undefined
  const extraBytes = chosen.slice(1).reduce((sum, one) => sum + (one.estimatedBytes ?? 0), 0)
  const { version, unmet, size, hasSmallSound } = versionFor(versions, choice, extraBytes)
  const fits = isUsual || version?.fits.includes(wanted)
  const container = fits ? wanted : wanted === 'webm' ? 'mkv' : 'mp4'
  const problems = [
    unmet.length > 0 && `This video has no version with ${unmet.join(' and ')}.`,
    !fits &&
      `It does not fit into a ${CONTAINER_NAMES[wanted]} file, so Grabmux will save it as ${CONTAINER_NAMES[container]}.`,
  ].filter((text) => text !== false)
  const messages = [...problems, ...(maxMb ? [sizeProblem(maxMb, size, version)] : [])]
  const about = {
    ...(maxMb && { maxMb }),
    message: messages.filter(Boolean).join(' ') || undefined,
    ...(problems.length > 0 && { lacksPicture: true }),
  }
  // yt-dlp still knows best when a site does not describe its versions.
  if (!version && isUsual) return about
  const kind = isCompatible ? AAC : (SOUND_FOR[container] ?? '')
  const pictureOf = (type: string) => (version ? `${type}[format_id='${version.id}']` : type)
  const small =
    hasSmallSound && smallSound && chosen.length === 0 && isUsual
      ? `${pictureOf('bv*')}+ba[format_id='${smallSound}']`
      : undefined
  const languages = chosen.map(({ id }) => `+ba${kind}[language=${id}]`).join('')
  const streams = [
    ...(small ? [small] : []),
    ...(languages ? [`${pictureOf('bv')}${languages}`] : []),
    `${pictureOf('bv*')}+ba${kind}`,
    ...(isCompatible ? [`${pictureOf('bv*')}+ba`] : []),
    pictureOf('b*'),
    ...BEST.slice(1),
  ]
  return {
    ...about,
    container,
    expects: { video: true, audio: isCertain },
    args: [
      ...['-f', streams.join('/')],
      ...(chosen.length > 1 ? ['--audio-multistreams'] : []),
      ...saveAs(container),
    ],
  }
}

/** What the site may have already, so that nothing has to be converted. */
const OWN_SOUND: Partial<Record<MadeFormat, string>> = {
  opus: 'ba[acodec^=opus]',
  aac: 'ba[acodec^=mp4a]',
  flac: 'ba[acodec=flac]',
}

/** A picture with these languages, or whatever the video has. */
function streamsIn(chosen: SoundTrack[]): string[] {
  const [first] = chosen
  if (!first) return BEST
  const separate = ['bv', ...chosen.map(({ id }) => `ba[language=${id}]`)].join('+')
  const streams = `${separate}/b[language=${first.id}]/bv*+ba/b`
  return ['-f', streams, ...(chosen.length > 1 ? ['--audio-multistreams'] : [])]
}

function settingsFor(
  choice: QualityChoice,
  availableResolutions: readonly number[],
  sound: Streams,
  chosen: SoundTrack[],
): DownloadSettings {
  const video = { video: true, audio: sound.isCertain }
  switch (choice.kind) {
    case 'best': {
      const { container = 'mkv' } = choice
      return { args: [...streamsIn(chosen), ...saveAs(container)], container, expects: video }
    }
    case 'resolution': {
      const { container = 'mkv' } = choice
      const wanted = choice.resolution
      const used = nearestResolution(wanted, availableResolutions) ?? wanted
      return {
        args: [...streamsIn(chosen), '-S', `res:${used}`, ...saveAs(container)],
        container,
        expects: video,
        ...(used !== wanted && {
          message: missingResolutionMessage(wanted, used),
        }),
      }
    }
    case 'files':
    case 'photo':
      return { args: [], container: null, expects: { video: false, audio: false } }
    case 'compatible':
      return {
        args: ['-t', 'mp4', ...(chosen.length > 0 ? streamsIn(chosen) : [])],
        container: 'mp4',
        expects: video,
      }
    case 'audio': {
      const makes = madeSoundOf(choice)
      const expects = { video: false, audio: true }
      const convert = makes && { makes }
      const inLanguage = (...streams: string[]) =>
        [
          ...chosen.flatMap(({ id }) => streams.map((one) => `${one}[language=${id}]`)),
          ...streams,
        ].join('/')
      if (sound.isInside) {
        // The smallest one, because the sound is the same in all of them.
        const args = ['-f', inLanguage('b'), '-S', '+res,+size,+br', '--extract-audio']
        return { args, container: null, expects, takesSoundOut: true, ...convert }
      }
      // Another stream is chosen for M4A, so nothing has to be converted.
      const own = makes && OWN_SOUND[makes.format]
      const streams = choice.format === 'm4a' ? ['ba[ext=m4a][acodec^=mp4a]'] : ['ba']
      const args = ['-f', inLanguage(...(own ? [own] : []), ...streams)]
      return { args, container: null, expects, ...convert }
    }
  }
}
