import {
  DEFAULT_CONTAINER,
  isVideoChoice,
  usualContainerSchema,
  withContainer,
  withMaxMb,
  withOwnPieces,
  withPicture,
  withSounds,
  withAvailableSound,
  type AvailableSound,
  type Container,
  type QualityChoice,
} from '@shared/quality'
import type { Video } from '@shared/api'
import { isAlone } from './extra-choices'
import type { Extra } from '@shared/extras'
import type { RecordingLimit } from '@shared/recording-limit'
import type { PictureWish } from '@shared/picture'
import { choiceOf, findPreset, type Preset } from '@shared/preset'
import { usualTracks, type SubtitleChoice, type SubtitleFormat } from '@shared/subtitles'
import { canSplit, type Split } from '@shared/split'
import { qualityValue } from './settings-choices'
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
  /** Small files beside the video. */
  extras: Extra[]
  chooseExtras: (extras: Extra[]) => void
  /** Only those files are saved, if there are some. */
  isWithoutVideo: boolean
  chooseWithoutVideo: (isWithoutVideo: boolean) => void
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
  /** The preset that was chosen last. */
  preset: string | null
  /** They are neither those of the preset nor the usual ones any more. */
  isChanged: boolean
  /** All of them were replaced at once, also those that a panel does not show. */
  isReplaced: boolean
  /** Takes over a preset, or without one the usual choices from Settings. */
  startWith: (preset: Preset | null, about?: StartFor) => void
  /** While the user gives them a name, to save them as a preset. */
  naming: { name: string; problem: string | null } | null
  nameChoices: (naming: Choices['naming']) => void
  /** They are saved as this preset now. */
  savedAs: (preset: string) => void
}

/** The videos that get the choices of a preset. */
export interface StartFor {
  /** Null if there are several, or if nothing is known about it. */
  video?: Video | null
  /** What it is, if not everything can be chosen for it. */
  sound?: AvailableSound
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
    | 'extras'
    | 'isWithoutVideo'
    | 'sounds'
    | 'languages'
    | 'embedSubtitles'
    | 'subtitleFormat'
    | 'preset'
    | 'isChanged'
    | 'isReplaced'
    | 'naming'
  >
>

/** This part of a store. */
export function createChoices(put: (change: Change) => void, get: () => Choices): Choices {
  const set = (change: Change) => put({ ...change, isChanged: true })
  return {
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
    // They belong to this video and are in no preset.
    choosePieces: (pieces) => (get().split ? set({ pieces, split: null }) : put({ pieces })),
    isExact: false,
    chooseExact: (isExact) => put({ isExact }),
    split: null,
    // It is about the whole video.
    chooseSplit: (split) => set({ split, pieces: [], isExact: false }),
    keepsSponsors: false,
    chooseSponsors: (keepsSponsors) => set({ keepsSponsors }),
    limit: null,
    chooseLimit: (limit) => put({ limit }),
    extras: [],
    chooseExtras: (extras) =>
      set(extras.length > 0 ? { extras } : { extras, isWithoutVideo: false }),
    isWithoutVideo: false,
    chooseWithoutVideo: (isWithoutVideo) => set({ isWithoutVideo }),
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
    preset: null,
    isChanged: false,
    isReplaced: false,
    startWith: (preset, about) => {
      const { pieces, isExact, limit } = get()
      const next = startingChoices(preset, about)
      put({ ...next, ...(!next.split && { pieces, isExact }), limit, isReplaced: true })
    },
    naming: null,
    nameChoices: (naming) => put({ naming }),
    savedAs: (preset) => put({ preset, isChanged: false, naming: null }),
  }
}

/** What a preset, or without one Settings, mean for these videos. */
export function startingChoices(preset: Preset | null, { video, sound }: StartFor = {}) {
  const { settings } = useAppStore.getState()
  const usual = preset ?? (settings && findPreset(settings, settings.defaultPreset))
  const { quality, subtitles } = settings
    ? choiceOf(settings, usual ?? undefined)
    : { quality: { kind: 'best' as const }, subtitles: undefined }
  const about = video ?? sound
  return {
    ...toChoices(
      {
        quality: about ? withAvailableSound(quality, about) : quality,
        ...(subtitles && { subtitles: { ...subtitles, isUsual: true } }),
      },
      video,
    ),
    ...{ preset: usual?.id ?? null, isChanged: false },
  }
}

export function chosenIn(choices: Choices, video?: Video | null): DownloadChoice {
  const { quality: wanted, container, picture, maxMb, sounds, languages } = choices
  const { embedSubtitles: embed, subtitleFormat: format } = choices
  const extras = !video?.isLive && choices.extras.length > 0 ? choices.extras : undefined
  if (extras && isAlone(choices, video)) return { quality: { kind: 'files', extras } }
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
    extras,
  })
  return { quality, ...subtitles }
}

/** Shows a choice that was made before, for a video whose details can be known. */
export const toChoices = ({ quality, subtitles }: DownloadChoice, video?: Video | null) => ({
  // Without the video there is no quality, until the user wants the video after all.
  quality: quality.kind === 'files' ? ({ kind: 'best' } as const) : quality,
  extras: quality.extras ?? [],
  isWithoutVideo: quality.kind === 'files',
  sounds: quality.sounds ?? [],
  pieces: toPieces(quality.part),
  isExact: quality.part?.isExact === true,
  split: quality.split ?? null,
  keepsSponsors: quality.keepsSponsors === true,
  limit: quality.limit ?? null,
  picture: ('picture' in quality && quality.picture) || {},
  maxMb: (isVideoChoice(quality) && quality.maxMb) || null,
  container: ('container' in quality && quality.container) || defaultContainer(),
  languages: languagesOf(subtitles, video),
  ...(subtitles && {
    embedSubtitles: subtitles.embed,
    subtitleFormat: subtitles.format ?? ('srt' as const),
  }),
  ...{ preset: null, isChanged: true, isReplaced: false, naming: null },
})

/** What makes two choices the same, without what belongs to one video. */
function gist(choices: ReturnType<typeof startingChoices>): string {
  const { quality, container, picture, maxMb, sounds, split, keepsSponsors, languages } = choices
  const { embedSubtitles, subtitleFormat, extras, isWithoutVideo } = choices
  const place = languages.length > 0 && [embedSubtitles, subtitleFormat]
  return JSON.stringify([
    ...[qualityValue(quality), container, picture, maxMb, sounds],
    ...[split, keepsSponsors, languages, place, extras, isWithoutVideo],
  ])
}

/** What was chosen for this video before. It is known again if it was a preset. */
export function choicesAgain(choice: DownloadChoice, video: Video) {
  const choices = toChoices(choice, video)
  const presets = [null, ...(useAppStore.getState().settings?.presets ?? [])]
  const same = presets
    .map((preset) => startingChoices(preset, { video }))
    .find((start) => gist(start) === gist({ ...start, ...choices }))
  return same ? { ...choices, preset: same.preset, isChanged: false } : choices
}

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

/** For videos that were not read yet. Null for none. */
export const usualSubtitlesIn = ({ subtitles }: DownloadChoice): SubtitleChoice | null =>
  subtitles ? { ...subtitles, isUsual: true } : null

const defaultContainer = () =>
  useAppStore.getState().settings?.defaultContainer ?? DEFAULT_CONTAINER
