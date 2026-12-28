import { extrasText } from '@shared/facts/video/extras'
import { CONTAINER_NAMES, isVideoChoice, qualityName, upTo } from '@shared/facts/video/quality'
import type { Choices } from './choices'
import { isAlone } from './extra-choices'
import { generalChoices, largeSoundNote } from '@shared/ui/settings/settings-choices'
import { generalSounds } from './sound-choices'

export type GeneralQualityProps = Pick<
  Choices,
  | 'quality'
  | 'chooseQuality'
  | 'container'
  | 'chooseContainer'
  | 'sounds'
  | 'chooseSounds'
  | 'maxMb'
  | 'chooseMaxMb'
> & {
  /** Of a site that has no pictures to choose. */
  isOnlySound?: boolean
}

/** What can be chosen for videos that were not read yet. */
export function generalQuality(choices: GeneralQualityProps) {
  const { quality, isOnlySound = false } = choices
  return {
    general: generalChoices(quality, isOnlySound),
    sound: generalSounds(choices),
    note: largeSoundNote(quality),
    hasContainer: quality.kind === 'best' || quality.kind === 'resolution',
    hasLimit: isVideoChoice(quality) && !isOnlySound,
  }
}

/** What is chosen for all videos of a list, in one line. */
export function generalText(choices: Choices & { isOnlySound: boolean }): string {
  const { isOnlySound, quality, container, maxMb, extras } = choices
  const { hasContainer, hasLimit } = generalQuality(choices)
  return [
    !isAlone(choices) && [
      qualityName(quality),
      hasContainer && !isOnlySound && CONTAINER_NAMES[container],
      hasLimit && maxMb !== null && upTo(maxMb),
    ],
    extrasText(extras),
  ]
    .flat()
    .filter(Boolean)
    .join(', ')
}
