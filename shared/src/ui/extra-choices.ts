import type { Video } from '@shared/api'
import { EXTRA_NAMES, EXTRAS, extrasText, withExtra } from '@shared/extras'
import type { Choices } from './choices'

type ExtraChoices = Pick<
  Choices,
  'extras' | 'chooseExtras' | 'isWithoutVideo' | 'chooseWithoutVideo'
>

/** Without any small file, there would be nothing to save. A stream that runs is always recorded. */
export const isAlone = (
  { extras, isWithoutVideo }: Pick<ExtraChoices, 'extras' | 'isWithoutVideo'>,
  video?: Pick<Video, 'isLive'> | null,
): boolean => isWithoutVideo && extras.length > 0 && !video?.isLive

/** The small files that can be saved beside a video or without it. */
export function extraChoices(choices: ExtraChoices, hasPicture = true) {
  const { extras, chooseExtras, isWithoutVideo, chooseWithoutVideo } = choices
  const main = hasPicture ? 'video' : 'sound'
  return {
    rows: EXTRAS.map((extra) => {
      const isChosen = extras.includes(extra)
      return {
        extra,
        name: EXTRA_NAMES[extra],
        isChosen,
        toggle: () => chooseExtras(withExtra(extras, extra, !isChosen)),
      }
    }),
    /** Nothing while there is nothing else to save. */
    alone:
      extras.length > 0
        ? {
            name: `Only this, without the ${main}`,
            isChosen: isWithoutVideo,
            toggle: () => chooseWithoutVideo(!isWithoutVideo),
          }
        : null,
    /** Instead of the qualities. */
    aloneText: isAlone(choices)
      ? `Grabmux saves only the ${extrasText(extras)}, without the ${main}.`
      : null,
    /** Back from there. */
    withVideo: { name: `Save the ${main} too`, choose: () => chooseWithoutVideo(false) },
    /** In one line. */
    text: extras.length > 0 ? extrasText(extras) : null,
  }
}
