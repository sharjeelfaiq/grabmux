import {
  DEFAULT_CONTAINER,
  isVideoChoice,
  isWithoutStreams,
  withContainer,
  withMaxMb,
  withOwnPieces,
  withPicture,
  withSounds,
  withAvailableSound,
  type AvailableSound,
  type Container,
  type QualityChoice,
} from '@shared/facts/video/quality'
import type { Video } from '@shared/api'
import type { Song } from '@shared/facts/files/song'
import { isAlone } from './extra-choices'
import { nameFor } from '@shared/ui/files/name-choices'
import { songFor } from '@shared/ui/files/song-choices'
import type { Extra } from '@shared/facts/video/extras'
import type { RecordingLimit } from '@shared/facts/live/recording-limit'
import type { PictureWish } from '@shared/facts/video/picture'
import { choiceOf, findPreset, type Preset } from '@shared/facts/video/preset'
import { usualTracks, type SubtitleChoice, type SubtitleFormat } from '@shared/facts/text/subtitles'
import { canSplit, type Split } from '@shared/facts/parts/split'
import { useAppStore } from '@shared/ui/app/app-store'
import { partsIn, toPieces, type Piece } from '@shared/ui/parts/part-choices'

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
  /** They begin exactly at the start, and the beginning of the picture is converted for that. */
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
  /** Corrected by the user, for a sound file. */
  song: Song | null
  chooseSong: (song: Song | null) => void
  /** What the user calls the video. Null for the title of the site. */
  ownName: string | null
  chooseOwnName: (ownName: string | null) => void
  /** The languages of the sound. Empty for the one that the site plays by itself. */
  sounds: string[]
  chooseSounds: (sounds: string[]) => void
  /** The chosen subtitles. */
  languages: string[]
  embedSubtitles: boolean
  /** Of files beside the video. */
  subtitleFormat: SubtitleFormat
  chooseLanguage: (id: string, isWanted: boolean) => void
  chooseLanguages: (languages: string[]) => void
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
    | 'song'
    | 'ownName'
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
    chooseExtras: (extras) => set({ extras }),
    isWithoutVideo: false,
    chooseWithoutVideo: (isWithoutVideo) => set({ isWithoutVideo }),
    song: null,
    chooseSong: (song) => put({ song }),
    ownName: null,
    chooseOwnName: (ownName) => put({ ownName }),
    sounds: [],
    chooseSounds: (sounds) => set({ sounds }),
    languages: [],
    embedSubtitles: false,
    subtitleFormat: 'srt',
    chooseLanguage: (id, isWanted) => {
      const others = get().languages.filter((language) => language !== id)
      set({ languages: isWanted ? [...others, id] : others })
    },
    chooseLanguages: (languages) => set({ languages }),
    chooseEmbed: (embedSubtitles) => set({ embedSubtitles }),
    chooseFormat: (subtitleFormat) => set({ subtitleFormat }),
    preset: null,
    isChanged: false,
    isReplaced: false,
    startWith: (preset, about) => {
      const { pieces, isExact, limit, song, ownName } = get()
      const next = startingChoices(preset, about)
      put({
        ...next,
        ...(!next.split && { pieces, isExact }),
        limit,
        song,
        ownName,
        isReplaced: true,
      })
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
  // Sites that have only sound have no subtitles.
  const isMusic = !video && sound?.hasPicture === false
  return {
    ...toChoices(
      {
        quality: about ? withAvailableSound(quality, about) : quality,
        ...(subtitles && { subtitles: { ...subtitles, isUsual: true } }),
      },
      video,
    ),
    ...(isMusic && { languages: [] }),
    ...{ preset: usual?.id ?? null, isChanged: false },
  }
}

export function chosenIn(choices: Choices, video?: Video | null): DownloadChoice {
  if (video?.isPhoto) return { quality: { kind: 'photo' } }
  const { quality: wanted, container, picture, maxMb, sounds, languages } = choices
  const { embedSubtitles: embed, subtitleFormat: format } = choices
  const extras = !video?.isLive && choices.extras.length > 0 ? choices.extras : undefined
  const hasSubtitles = languages.length > 0
  const name = nameFor(choices, video)
  if (isAlone(choices, video)) {
    const quality = {
      kind: 'files',
      ...(name && { name }),
      ...(extras && { extras }),
      ...(hasSubtitles && { hasSubtitles }),
    } as const
    return { quality, ...(hasSubtitles && { subtitles: { languages, embed: false, format } }) }
  }
  const subtitles = hasSubtitles && { subtitles: { languages, embed, format } }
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
    song: wanted.kind === 'audio' ? songFor(choices, video) : undefined,
    name,
  })
  return { quality, ...subtitles }
}

/** Shows a choice that was made before, for a video whose details can be known. */
export const toChoices = ({ quality, subtitles }: DownloadChoice, video?: Video | null) => ({
  // Without the video there is no quality, until the user wants the video after all.
  quality: isWithoutStreams(quality) ? ({ kind: 'best' } as const) : quality,
  extras: quality.extras ?? [],
  isWithoutVideo: quality.kind === 'files',
  song: quality.song ?? null,
  ownName: quality.name ?? null,
  sounds: quality.sounds ?? [],
  pieces: toPieces(quality.part),
  isExact: quality.part?.isExact === true,
  split: quality.split ?? null,
  keepsSponsors: quality.keepsSponsors === true,
  limit: quality.limit ?? null,
  picture: ('picture' in quality && quality.picture) || {},
  maxMb: (isVideoChoice(quality) && quality.maxMb) || null,
  container: ('container' in quality && quality.container) || defaultContainer(),
  languages: quality.kind === 'files' && !quality.hasSubtitles ? [] : languagesOf(subtitles, video),
  ...(subtitles && {
    embedSubtitles: subtitles.embed,
    subtitleFormat: subtitles.format ?? ('srt' as const),
  }),
  ...{ preset: null, isChanged: true, isReplaced: false, naming: null },
})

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

export const defaultContainer = () =>
  useAppStore.getState().settings?.defaultContainer ?? DEFAULT_CONTAINER
