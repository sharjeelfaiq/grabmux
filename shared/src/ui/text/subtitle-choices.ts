import type { Settings, Video } from '@shared/api'
import { LANGUAGES, languageName } from '@shared/facts/text/language-names'
import {
  MAX_USUAL_LANGUAGES,
  subtitleFormatSchema,
  trackName,
  usualTracks,
  type SubtitleFormat,
  type SubtitleTrack,
} from '@shared/facts/text/subtitles'
import { choiceOf, findPreset } from '@shared/facts/video/preset'
import { useAppStore } from '@shared/ui/app/app-store'
import type { Choices } from '@shared/ui/video/choices'
import { changeInTurn } from '@shared/ui/settings/settings-in-turn'

export const SUBTITLE_PLACES = [
  { value: false, label: 'Files beside it' },
  { value: true, label: 'Inside the video' },
]
export const SUBTITLE_FORMATS = subtitleFormatSchema.options.map((value) => ({
  value,
  label: value === 'txt' ? 'Text' : value.toUpperCase(),
}))
export const FORMAT_NOTES: Record<SubtitleFormat, string> = {
  srt: 'Nearly every player shows SRT.',
  vtt: 'VTT is for web pages.',
  ass: 'ASS is for editing how the text looks.',
  lrc: 'LRC is for music players, which show it like the words of a song.',
  txt: 'Only the words to read, without times and repeated lines.',
}

export const AUTOMATIC_NOTE =
  'Automatic captions are made by speech recognition, so they can have mistakes.'
export const TRANSLATION_NOTE =
  'YouTube translates its automatic captions by machine, so expect mistakes. It gives out only a few of them at a time.'

/** What the user sees of a long list: the languages with these words, and always the chosen ones. */
export function translationsFor(
  { translations = [] }: Video,
  { languages, isOpen, words }: { languages: string[]; isOpen: boolean; words: string },
): SubtitleTrack[] {
  const wanted = words.trim().toLowerCase()
  return translations.filter(
    ({ id, name }) =>
      languages.includes(id) || (isOpen && `${name} ${id}`.toLowerCase().includes(wanted)),
  )
}

export const USUAL_NOTE =
  'If a video has subtitles in these languages, they are chosen by themselves, also in the queue and in lists. If one is missing, the video is saved without it, and Grabmux says so.'

/** Files of their own, because the file has no picture to show them on, or there is no such file. */
export const areFiles = ({ quality, isWithoutVideo, embedSubtitles }: Choices): boolean =>
  quality.kind === 'audio' || isWithoutVideo || !embedSubtitles

/** The remembered languages, and what can be done with them. */
export function usualLanguages({ subtitleLanguages: chosen }: Settings) {
  /** The code goes to the end, or is only taken out. */
  const change = (code: string, isWanted: boolean) =>
    void changeInTurn(({ subtitleLanguages }) => {
      const others = subtitleLanguages.filter((one) => one !== code)
      return useAppStore.getState().setSubtitles({
        subtitleLanguages: (isWanted ? [...others, code] : others).slice(0, MAX_USUAL_LANGUAGES),
      })
    })
  return {
    chosen: chosen.map((code) => ({ code, name: languageName(code) })),
    /** Nothing when there is no room for another one. */
    others:
      chosen.length < MAX_USUAL_LANGUAGES
        ? [
            { value: '', label: 'Add a language' },
            ...LANGUAGES.filter(({ value }) => !chosen.includes(value)),
          ]
        : [],
    add: (code: string) => code && change(code, true),
    remove: (code: string) => change(code, false),
  }
}

type Place = SubtitleFormat | 'inside'
export const USUAL_PLACES: { value: Place; label: string }[] = [
  ...SUBTITLE_FORMATS.map(({ value, label }) => ({ value, label: `${label} beside the video` })),
  { value: 'inside', label: 'Inside the video' },
]
export const usualPlace = ({ embedSubtitles, subtitleFormat }: Settings): Place =>
  embedSubtitles ? 'inside' : subtitleFormat
export const setUsualPlace = (place: Place) =>
  useAppStore
    .getState()
    .setSubtitles(
      place === 'inside'
        ? { embedSubtitles: true }
        : { embedSubtitles: false, subtitleFormat: place },
    )

/** The chosen subtitles in one line. */
export function subtitlesText(video: Video, choices: Choices): string {
  if (video.subtitles.length === 0) return 'This video has none'
  const { chosen, missing } = subtitlesOf(video, choices)
  return [...(chosen.length > 0 ? chosen : ['None']), ...missing.map((name) => `no ${name}`)].join(
    ', ',
  )
}

/** The same where it does not stand beside the word Subtitles. */
export function subtitleWords(video: Video, choices: Choices): string {
  const { chosen, missing } = subtitlesOf(video, choices)
  const names = [
    ...(chosen.length > 0 ? [`${chosen.join(', ')} subtitles`] : []),
    ...missing.map((name) => `no ${name} subtitles`),
  ]
  const words = names.join(', ') || 'no subtitles'
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function subtitlesOf({ subtitles, translations = [] }: Video, choices: Choices) {
  const chosen = [...subtitles, ...translations]
    .filter(({ id }) => choices.languages.includes(id))
    .map(trackName)
  const { settings } = useAppStore.getState()
  const wanted = settings
    ? choiceOf(settings, findPreset(settings, choices.preset ?? settings.defaultPreset)).subtitles
        .languages
    : []
  return { chosen, missing: usualTracks(subtitles, wanted).missing }
}
