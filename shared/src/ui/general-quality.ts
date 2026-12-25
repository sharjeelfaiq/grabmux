import { isVideoChoice } from '@shared/quality'
import type { Choices } from './choices'
import { generalChoices, largeSoundNote } from './settings-choices'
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
