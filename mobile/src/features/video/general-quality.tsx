import { qualityName } from '@shared/facts/video/quality'
import { generalQuality, type GeneralQualityProps } from '@shared/ui/video/general-quality'
import { CONTAINER_CHOICES, qualityValue } from '@shared/ui/settings/settings-choices'
import { RadioChoices } from '../../ui/choice'
import { Named } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Text } from '../../ui/text'
import { SizeLimit } from './size-limit'

/** Quality and file type for videos that were not read yet. */
export function GeneralQuality(choices: GeneralQualityProps) {
  const { quality, chooseQuality, container, chooseContainer, isOnlySound } = choices
  const { general, sound, note, hasContainer, hasLimit } = generalQuality(choices)
  return (
    <>
      <Named name="Quality">
        <Select
          label="Quality"
          value={qualityValue(quality)}
          options={general.map((one) => ({ value: qualityValue(one), label: qualityName(one) }))}
          onChange={(value) => {
            const picked = general.find((one) => qualityValue(one) === value)
            if (picked) chooseQuality(picked)
          }}
        />
      </Named>
      {!isOnlySound && (
        <Named name="Language of the sound">
          <Select
            label="Language of the sound"
            value={sound.value}
            options={sound.options}
            onChange={sound.choose}
          />
        </Named>
      )}
      {hasContainer && (
        <Named name="File type">
          <RadioChoices
            label="File type"
            choices={CONTAINER_CHOICES}
            chosen={container}
            onChange={chooseContainer}
          />
        </Named>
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
