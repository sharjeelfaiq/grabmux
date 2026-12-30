import { FUNCTIONS } from '@shared/facts/app/functions'
import type { Settings, Video } from '@shared/api'
import { EXTRA_NAMES, EXTRAS, withExtra } from '@shared/facts/video/extras'
import { LANGUAGES, languageName } from '@shared/facts/text/language-names'
import { usualTracks } from '@shared/facts/text/subtitles'
import { useAppStore } from '@shared/ui/app/app-store'
import type { Choices } from './choices'
import { SUBTITLE_FORMATS } from '@shared/ui/text/subtitle-choices'

/** Only small files are saved. A stream that runs is always recorded. */
export const isAlone = (
  { isWithoutVideo }: Pick<Choices, 'isWithoutVideo'>,
  video?: Pick<Video, 'isLive' | 'isPhoto'> | null,
): boolean => isWithoutVideo && !video?.isLive && !video?.isPhoto

/** No small file is chosen, or the video does not have it. */
export const hasNothing = ({ extras, languages }: Pick<Choices, 'extras' | 'languages'>): boolean =>
  extras.length === 0 && languages.length === 0

export interface ExtrasFor {
  choices: Choices
  /** Missing if the choices are for several videos. */
  video?: Video
  isOnlySound?: boolean
  /** Phones have no files that open a page, so the text has the link. */
  isPhone?: boolean
}

/** The small files that can be saved beside a video or without it. */
export function extraChoices({ choices, video, isOnlySound, isPhone }: ExtrasFor) {
  const { extras, chooseExtras, languages, isWithoutVideo, chooseWithoutVideo } = choices
  const main = (video ? !video.hasPicture : isOnlySound) ? 'sound' : 'video'
  const subtitles = {
    name: 'Subtitles',
    isChosen: languages.length > 0,
    toggle: () => choices.chooseLanguages(languages.length > 0 ? [] : usualIn(video)),
  }
  const hasSubtitles = video ? video.subtitles.length > 0 : !isOnlySound
  const names = [
    ...(languages.length > 0 ? ['subtitles'] : []),
    ...extras.map((extra) => EXTRA_NAMES[extra].toLowerCase()),
  ]
  return {
    rows: [
      ...(hasSubtitles ? [subtitles] : []),
      ...EXTRAS.filter((extra) => !isPhone || extra !== 'link' || extras.includes(extra)).map(
        (extra) => {
          const isChosen = extras.includes(extra)
          return {
            name: isPhone && extra === 'description' ? 'Description and link' : EXTRA_NAMES[extra],
            isChosen,
            toggle: () => chooseExtras(withExtra(extras, extra, !isChosen)),
          }
        },
      ),
      // Without them, this would leave nothing to save.
      ...(names.length > 0 || isWithoutVideo
        ? [
            {
              name: `Only these files, without the ${main}`,
              isChosen: isWithoutVideo,
              toggle: () => chooseWithoutVideo(!isWithoutVideo),
            },
          ]
        : []),
    ],
    /** Instead of the qualities. */
    aloneText: !isWithoutVideo
      ? null
      : names.length === 0
        ? video && !hasSubtitles
          ? `This ${main} has no subtitles. Choose something else under Options, or save the ${main}.`
          : `Nothing is chosen yet. Choose something under ${video ? 'Options' : FUNCTIONS.extras.name}, or save the ${main}.`
        : `Grabmux saves only the ${listed(names)}, without the ${main}.`,
    /** Back from there. */
    withVideo: { name: `Save the ${main} too`, choose: () => chooseWithoutVideo(false) },
    /** In one line. */
    text: names.length > 0 ? names.join(', ') : null,
  }
}

/** Like "subtitles, the description and the link to the page". */
const listed = (names: readonly string[]): string =>
  [names.slice(0, -1).join(', the '), names.at(-1)].filter(Boolean).join(' and the ')

/** The languages from Settings, or one that the user can change then. */
function usualIn(video: Video | undefined): string[] {
  const wanted = useAppStore.getState().settings?.subtitleLanguages ?? []
  if (!video) return wanted.length > 0 ? wanted : ['en']
  const { found } = usualTracks(video.subtitles, wanted)
  return (found.length > 0 ? found : video.subtitles.slice(0, 1)).map(({ id }) => id)
}

/** For several videos, nobody knows yet which languages they have. Nothing without subtitles. */
export function generalSubtitles(choices: Choices, settings: Settings | null) {
  const { languages, chooseLanguages, subtitleFormat, chooseFormat } = choices
  const [first, ...others] = languages
  if (first === undefined) return null
  const usual = settings?.subtitleLanguages ?? []
  const several = [languages, usual].find((all) => all.length > 1) ?? []
  const all = several.join()
  return {
    language: {
      value: others.length > 0 ? languages.join() : first,
      options: [
        ...(several.length > 0
          ? [{ value: all, label: several.map(languageName).join(' and ') }]
          : []),
        ...LANGUAGES,
      ],
      choose: (value: string) => chooseLanguages(value.split(',')),
    },
    format: { value: subtitleFormat, options: SUBTITLE_FORMATS, choose: chooseFormat },
    isAsked: choices.isWithoutVideo || !choices.embedSubtitles || choices.quality.kind === 'audio',
  }
}
