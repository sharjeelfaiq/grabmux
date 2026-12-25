import { NativeSelect } from '@/components/ui/native-select'
import { RadioChoices } from '@/components/ui/radio-choices'
import { qualityName } from '@shared/quality'
import type { Choices } from '@shared/ui/choices'
import { CONTAINER_CHOICES, generalChoices, qualityValue } from '@shared/ui/settings-choices'
import { generalSounds } from '@shared/ui/sound-choices'
import { SizeLimit } from '@/components/size-limit'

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
      <NativeSelect
        aria-label="Quality"
        value={qualityValue(quality)}
        onChange={({ target }) => {
          const picked = general.find((one) => qualityValue(one) === target.value)
          if (picked) chooseQuality(picked)
        }}
      >
        {general.map((one) => (
          <option key={qualityValue(one)} value={qualityValue(one)}>
            {qualityName(one)}
          </option>
        ))}
      </NativeSelect>
      {!isOnlySound && (
        <NativeSelect
          aria-label="Language of the sound"
          value={sound.value}
          onChange={({ target }) => sound.choose(target.value)}
        >
          {sound.options.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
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
