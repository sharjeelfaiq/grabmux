import { qualityName } from '@shared/quality'
import type { Choices } from '@shared/ui/choices'
import { CONTAINER_CHOICES, generalChoices, qualityValue } from '@shared/ui/settings-choices'
import { generalSounds } from '@shared/ui/sound-choices'
import { RadioChoices } from '../ui/choice'
import { Select } from '../ui/select'
import { SizeLimit } from './size-limit'

type GeneralQualityProps = Pick<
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

/** Quality and file type for videos that were not read yet. */
export function GeneralQuality(choices: GeneralQualityProps) {
  const { quality, chooseQuality, container, chooseContainer, isOnlySound } = choices
  const general = generalChoices(quality, isOnlySound)
  const sound = generalSounds(choices)
  return (
    <>
      <Select
        label="Quality"
        value={qualityValue(quality)}
        options={general.map((one) => ({ value: qualityValue(one), label: qualityName(one) }))}
        onChange={(value) => {
          const picked = general.find((one) => qualityValue(one) === value)
          if (picked) chooseQuality(picked)
        }}
      />
      {!isOnlySound && (
        <Select
          label="Language of the sound"
          value={sound.value}
          options={sound.options}
          onChange={sound.choose}
        />
      )}
      {(quality.kind === 'best' || quality.kind === 'resolution') && (
        <RadioChoices
          label="File type"
          choices={CONTAINER_CHOICES}
          chosen={container}
          onChange={chooseContainer}
        />
      )}
      {quality.kind !== 'audio' && !isOnlySound && <SizeLimit {...choices} />}
    </>
  )
}
