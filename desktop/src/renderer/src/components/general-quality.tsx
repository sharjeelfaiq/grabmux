import { Named } from '@/components/ui/named'
import { NativeSelect } from '@/components/ui/native-select'
import { RadioChoices } from '@/components/ui/radio-choices'
import { qualityName } from '@shared/facts/video/quality'
import { generalQuality, type GeneralQualityProps } from '@shared/ui/video/general-quality'
import { CONTAINER_CHOICES, qualityValue } from '@shared/ui/settings/settings-choices'
import { SizeLimit } from '@/components/size-limit'

/** Quality and file type for videos that were not read yet. */
export function GeneralQuality(choices: GeneralQualityProps) {
  const { quality, chooseQuality, container, chooseContainer, isOnlySound } = choices
  const { general, sound, note, hasContainer, hasLimit } = generalQuality(choices)
  return (
    <>
      <Named name="Quality">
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
      </Named>
      {!isOnlySound && (
        <Named name="Language of the sound">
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
      {hasLimit && <SizeLimit {...choices} isNamed />}
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </>
  )
}
