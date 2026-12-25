import {
  missingResolutionMessage,
  mp3Kbps,
  mp3LevelOf,
  nearestResolution,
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
  /** Set when the file will differ from what the user asked for. */
  message?: string
}

const BEST = ['-f', 'bv*+ba/b']
// Merging and remuxing copy the streams. Nothing is re-encoded.
const saveAs = (container: Container) => [
  ...['--merge-output-format', container],
  ...['--remux-video', container],
]

interface Sound {
  isInside: boolean
  isCertain: boolean
  /** The languages of the video, as far as its site names them. */
  tracks?: SoundTrack[]
}

/** Turns a quality choice into yt-dlp options. */
export function downloadSettings(
  choice: QualityChoice,
  availableResolutions: readonly number[],
  sound: Sound = { isInside: false, isCertain: true },
): DownloadSettings {
  const { tracks = [] } = sound
  const { found, missing } = wantedSounds(tracks, choice.sounds ?? [])
  const chosen = choice.kind === 'audio' ? found.slice(0, 1) : found
  const usual = tracks.length > 1 ? usualSound(tracks) : undefined
  const inFile = chosen.length > 0 ? chosen : usual ? [usual] : []
  const settings = settingsFor(choice, availableResolutions, sound, chosen)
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
  sound: Sound,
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
