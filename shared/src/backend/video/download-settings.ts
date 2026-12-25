import type { Version } from '@shared/picture'
import {
  CONTAINER_NAMES,
  missingResolutionMessage,
  mp3Kbps,
  mp3LevelOf,
  nearestResolution,
  versionFor,
  type Container,
  type QualityChoice,
} from '@shared/quality'
import { languagesText, usualSound, wantedSounds, type SoundTrack } from '@shared/sound-languages'

export interface DownloadSettings {
  /** yt-dlp options that pick the streams and the file type. */
  args: string[]
  /** File type of the finished file, or null to keep the original one. */
  container: Container | null
  expects: { video: boolean; audio: boolean }
  /** The sound is taken out of a file that also has a picture. */
  takesSoundOut?: boolean
  /** The finished sound is converted to an MP3 with this many kbit/s. */
  mp3Kbps?: number
  /** The languages of the sound, in the order of the file. */
  sounds?: SoundTrack[]
  /** The video does not have all the languages that were chosen. */
  lacksSound?: boolean
  /** A wish for the picture or the file type could not be met. */
  lacksPicture?: boolean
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
}

/** Turns a quality choice into yt-dlp options. */
export function downloadSettings(
  choice: QualityChoice,
  availableResolutions: readonly number[],
  streams: Streams = { isInside: false, isCertain: true },
): DownloadSettings {
  const { tracks = [] } = streams
  const { found, missing } = wantedSounds(tracks, choice.sounds ?? [])
  const chosen = choice.kind === 'audio' ? found.slice(0, 1) : found
  const usual = tracks.length > 1 ? usualSound(tracks) : undefined
  const inFile = chosen.length > 0 ? chosen : usual ? [usual] : []
  const settings =
    pictureSettings(choice, streams, chosen) ??
    settingsFor(choice, availableResolutions, streams, chosen)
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

/** Which sound fits into these without conversion. */
const SOUND_FOR: Partial<Record<Container, string>> = {
  webm: "[acodec~='^(opus|vorbis)']",
  mov: "[acodec~='^(mp4a|aac)']",
}

/** For wishes that yt-dlp would not follow by itself, the one picture that meets them is named. */
function pictureSettings(
  choice: QualityChoice,
  { versions = [], isCertain }: Streams,
  chosen: SoundTrack[],
): DownloadSettings | undefined {
  if (choice.kind !== 'best' && choice.kind !== 'resolution') return undefined
  const { container: wanted = 'mkv', picture } = choice
  const isUsual = wanted === 'mp4' || wanted === 'mkv'
  if (!picture && isUsual) return undefined
  const { version, unmet } = versionFor(versions, choice)
  const fits = isUsual || version?.fits.includes(wanted)
  const container = fits ? wanted : wanted === 'webm' ? 'mkv' : 'mp4'
  const messages = [
    unmet.length > 0 && `This video has no version with ${unmet.join(' and ')}.`,
    !fits &&
      `It does not fit into a ${CONTAINER_NAMES[wanted]} file, so Grabmux will save it as ${CONTAINER_NAMES[container]}.`,
  ].filter((text) => text !== false)
  const about = {
    container,
    expects: { video: true, audio: isCertain },
    ...(messages.length > 0 && { message: messages.join(' '), lacksPicture: true }),
  }
  const [first] = chosen
  const kind = SOUND_FOR[container] ?? ''
  const pictureOf = (type: string) => (version ? `${type}[format_id='${version.id}']` : type)
  const sound = chosen.length > 0 ? chosen.map(({ id }) => `+ba${kind}[language=${id}]`) : []
  const usual = `${pictureOf('bv*')}+ba${kind}/${pictureOf('b*')}`
  const streams = [first && `${pictureOf('bv')}${sound.join('')}`, usual, ...BEST.slice(1)]
  return {
    ...about,
    args: [
      ...['-f', streams.filter(Boolean).join('/')],
      ...(chosen.length > 1 ? ['--audio-multistreams'] : []),
      ...saveAs(container),
    ],
  }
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
    case 'compatible':
      return {
        args: ['-t', 'mp4', ...(chosen.length > 0 ? streamsIn(chosen) : [])],
        container: 'mp4',
        expects: video,
      }
    case 'audio': {
      const level = mp3LevelOf(choice)
      const expects = { video: false, audio: true }
      const convert = level && { mp3Kbps: mp3Kbps(level) }
      const inLanguage = (streams: string) =>
        [...chosen.map(({ id }) => `${streams}[language=${id}]`), streams].join('/')
      if (sound.isInside) {
        // The smallest one, because the sound is the same in all of them.
        const args = ['-f', inLanguage('b'), '-S', '+res,+size,+br', '--extract-audio']
        return { args, container: null, expects, takesSoundOut: true, ...convert }
      }
      // Another stream is chosen for M4A, so nothing has to be converted.
      const streams = choice.format === 'm4a' ? 'ba[ext=m4a][acodec^=mp4a]' : 'ba'
      return { args: ['-f', inLanguage(streams)], container: null, expects, ...convert }
    }
  }
}
