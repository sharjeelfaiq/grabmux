import { qualityName } from '@shared/quality'
import type { Choices } from '@shared/ui/choices'
import { CONTAINER_CHOICES, generalChoices, qualityValue } from '@shared/ui/settings-choices'
import { RadioChoices } from '../ui/choice'
import { Select } from '../ui/select'

type GeneralQualityProps = Pick<
  Choices,
  'quality' | 'chooseQuality' | 'container' | 'chooseContainer'
>

/** Quality and file type for videos that were not read yet. */
export function GeneralQuality(choices: GeneralQualityProps) {
  const { quality, chooseQuality, container, chooseContainer } = choices
  const general = generalChoices(quality)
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
      {(quality.kind === 'best' || quality.kind === 'resolution') && (
        <RadioChoices
          label="File type"
          choices={CONTAINER_CHOICES}
          chosen={container}
          onChange={chooseContainer}
        />
      )}
    </>
  )
}
