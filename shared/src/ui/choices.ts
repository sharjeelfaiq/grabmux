import {
  DEFAULT_CONTAINER,
  usualContainerSchema,
  withContainer,
  withMaxMb,
  withOwnPieces,
  withPicture,
  withSounds,
  type Container,
  type QualityChoice,
} from '@shared/quality'
import type { Video } from '@shared/api'
import type { RecordingLimit } from '@shared/recording-limit'
import type { PictureWish } from '@shared/picture'
import { trackName, usualTracks, type SubtitleChoice, type SubtitleFormat } from '@shared/subtitles'
import { canSplit, type Split } from '@shared/split'
import { useAppStore } from './app-store'
import { partsIn, toPieces, type Piece } from './part-choices'

export interface DownloadChoice {
  quality: QualityChoice
  subtitles?: SubtitleChoice
}

/** What the user chooses for one video, in the panel of a link and for a video in the queue. */
export interface Choices {
  quality: QualityChoice
  chooseQuality: (quality: QualityChoice) => void
  /** The file type, for the qualities that do not have a fixed one. */
  container: Container
  chooseContainer: (container: Container) => void
  /** Wishes for the picture beside its size. */
  picture: PictureWish
  choosePicture: (picture: PictureWish) => void
  /** The largest size in megabytes, or null for any. */
  maxMb: number | null
  chooseMaxMb: (maxMb: number | null) => void
  /** The parts that are saved, as the user types them. Empty for the whole video. */
  pieces: Piece[]
  choosePieces: (pieces: Piece[]) => void
  /** They begin exactly at the start, and the picture is converted for that. */
  isExact: boolean
  chooseExact: (isExact: boolean) => void
  /** One file for each chapter, or null for a single file. */
  split: Split | null
  chooseSplit: (split: Split | null) => void
  /** The parts that viewers have marked stay as they are in this video. */
  keepsSponsors: boolean
  chooseSponsors: (keepsSponsors: boolean) => void
  /** When the recording of a stream ends by itself. Null for the end of the stream. */
  limit: RecordingLimit | null
  chooseLimit: (limit: RecordingLimit | null) => void
  /** The languages of the sound. Empty for the one that the site plays by itself. */
  sounds: string[]
  chooseSounds: (sounds: string[]) => void
  /** The chosen subtitles. */
  languages: string[]
  embedSubtitles: boolean
  /** Of files beside the video. */
  subtitleFormat: SubtitleFormat
  chooseLanguage: (id: string, isWanted: boolean) => void
  chooseEmbed: (embed: boolean) => void
  chooseFormat: (format: SubtitleFormat) => void
}

type Change = Partial<
  Pick<
    Choices,
    | 'quality'
    | 'container'
    | 'picture'
    | 'maxMb'
    | 'pieces'
    | 'isExact'
    | 'split'
    | 'keepsSponsors'
    | 'limit'
    | 'sounds'
    | 'languages'
    | 'embedSubtitles'
    | 'subtitleFormat'
  >
>

/** This part of a store. */
export const createChoices = (set: (change: Change) => void, get: () => Choices): Choices => ({
  quality: { kind: 'best' },
  chooseQuality: (quality) => {
    // One exact version belongs to the resolution before.
    const picture = { ...get().picture }
    delete picture.version
    set({ quality, picture })
  },
  container: DEFAULT_CONTAINER,
  chooseContainer: (container) => set({ container }),
  picture: {},
  choosePicture: (picture) => set({ picture }),
  maxMb: null,
  chooseMaxMb: (maxMb) => {
    // One exact version has the size that it has.
    const picture = { ...get().picture }
    delete picture.version
    set({ maxMb, picture })
  },
  pieces: [],
  choosePieces: (pieces) => set({ pieces, split: null }),
  isExact: false,
  chooseExact: (isExact) => set({ isExact }),
  split: null,
  // It is about the whole video.
  chooseSplit: (split) => set({ split, pieces: [], isExact: false }),
  keepsSponsors: false,
  chooseSponsors: (keepsSponsors) => set({ keepsSponsors }),
  limit: null,
  chooseLimit: (limit) => set({ limit }),
  sounds: [],
  chooseSounds: (sounds) => set({ sounds }),
  languages: [],
  embedSubtitles: false,
  subtitleFormat: 'srt',
  chooseLanguage: (id, isWanted) => {
    const others = get().languages.filter((language) => language !== id)
    set({ languages: isWanted ? [...others, id] : others })
  },
  chooseEmbed: (embedSubtitles) => set({ embedSubtitles }),
  chooseFormat: (subtitleFormat) => set({ subtitleFormat }),
})

export function chosenIn(choices: Choices, video?: Video | null): DownloadChoice {
  const { quality: wanted, container, picture, maxMb, sounds, languages } = choices
  const { embedSubtitles: embed, subtitleFormat: format } = choices
  const subtitles = languages.length > 0 && { subtitles: { languages, embed, format } }
  const inFile = withMaxMb(withPicture(withContainer(wanted, container), picture), maxMb)
  // Several parts are several files, see partsIn.
  const { parts } = partsIn(choices, video?.durationSeconds ?? null)
  const part = parts.length === 1 ? parts[0] : undefined
  const { split } = choices
  const isSplit = split && !part && (!video || canSplit(video.chapters))
  const quality = withOwnPieces(withSounds(inFile, sounds), {
    part,
    split: isSplit ? split : undefined,
    keepsSponsors: choices.keepsSponsors || undefined,
    limit: (video?.isLive && choices.limit) || undefined,
  })
  return { quality, ...subtitles }
}

/** Shows a choice that was made before, for a video whose details can be known. */
export const toChoices = ({ quality, subtitles }: DownloadChoice, video?: Video | null) => ({
  quality,
  sounds: quality.sounds ?? [],
  pieces: toPieces(quality.part),
  isExact: quality.part?.isExact === true,
  split: quality.split ?? null,
  keepsSponsors: quality.keepsSponsors === true,
  limit: quality.limit ?? null,
  picture: ('picture' in quality && quality.picture) || {},
  maxMb: (quality.kind !== 'audio' && quality.maxMb) || null,
  container: ('container' in quality && quality.container) || defaultContainer(),
  languages: languagesOf(subtitles, video),
  ...(subtitles && {
    embedSubtitles: subtitles.embed,
    subtitleFormat: subtitles.format ?? ('srt' as const),
  }),
})

/** For several videos, only what every one of them can have. */
export function toGeneralChoices(choice: DownloadChoice) {
  const choices = toChoices(choice)
  const { success } = usualContainerSchema.safeParse(choices.container)
  const whole = { pieces: [], isExact: false, split: null, keepsSponsors: false, limit: null }
  return { ...choices, ...whole, picture: {}, ...(!success && { container: defaultContainer() }) }
}

function languagesOf(subtitles: SubtitleChoice | undefined, video?: Video | null): string[] {
  if (!subtitles) return []
  const { languages, isUsual } = subtitles
  return isUsual && video
    ? usualTracks(video.subtitles, languages).found.map(({ id }) => id)
    : languages
}

/** What Settings say about subtitles, for a video that was just read. */
export function usualSubtitles(video: Video | undefined) {
  const { settings } = useAppStore.getState()
  if (!settings || !video) return { languages: [] }
  const { subtitleLanguages, embedSubtitles, subtitleFormat } = settings
  const { found } = usualTracks(video.subtitles, subtitleLanguages)
  return { languages: found.map(({ id }) => id), embedSubtitles, subtitleFormat }
}

export const defaultContainer = () =>
  useAppStore.getState().settings?.defaultContainer ?? DEFAULT_CONTAINER

/** The chosen subtitles in one line. */
export function subtitlesText({ subtitles, translations = [] }: Video, choices: Choices): string {
  if (subtitles.length === 0) return 'This video has none'
  const chosen = [...subtitles, ...translations]
    .filter(({ id }) => choices.languages.includes(id))
    .map(trackName)
  const wanted = useAppStore.getState().settings?.subtitleLanguages ?? []
  const missing = usualTracks(subtitles, wanted).missing.map((name) => `no ${name}`)
  return [...(chosen.length > 0 ? chosen : ['None']), ...missing].join(', ')
}
