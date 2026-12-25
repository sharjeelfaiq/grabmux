import { qualityName } from '@shared/quality'
import { generalQuality, type GeneralQualityProps } from '@shared/ui/general-quality'
import { CONTAINER_CHOICES, qualityValue } from '@shared/ui/settings-choices'
import { RadioChoices } from '../ui/choice'
import { Select } from '../ui/select'
import { Text } from '../ui/text'
import { SizeLimit } from './size-limit'

/** Quality and file type for videos that were not read yet. */
export function GeneralQuality(choices: GeneralQualityProps) {
  const { quality, chooseQuality, container, chooseContainer, isOnlySound } = choices
  const { general, sound, note, hasContainer, hasLimit } = generalQuality(choices)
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
      {hasContainer && (
        <RadioChoices
          label="File type"
          choices={CONTAINER_CHOICES}
          chosen={container}
          onChange={chooseContainer}
        />
      )}
      {hasLimit && <SizeLimit {...choices} />}
      {note && (
        <Text size="small" tone="muted">
          {note}
        </Text>
      )}
    </>
  )
}
