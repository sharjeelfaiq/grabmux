import { NativeSelect } from '@/components/ui/native-select'
import { RadioChoices } from '@/components/ui/radio-choices'
import { qualityName } from '@shared/quality'
import { generalQuality, type GeneralQualityProps } from '@shared/ui/general-quality'
import { CONTAINER_CHOICES, qualityValue } from '@shared/ui/settings-choices'
import { SizeLimit } from '@/components/size-limit'

/** Quality and file type for videos that were not read yet. */
export function GeneralQuality(choices: GeneralQualityProps) {
  const { quality, chooseQuality, container, chooseContainer, isOnlySound } = choices
  const { general, sound, note, hasContainer, hasLimit } = generalQuality(choices)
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
      {hasContainer && (
        <RadioChoices
          label="File type"
          choices={CONTAINER_CHOICES}
          chosen={container}
          onChange={chooseContainer}
        />
      )}
      {hasLimit && <SizeLimit {...choices} />}
      {note && <p className="basis-full text-sm text-muted-foreground">{note}</p>}
    </>
  )
}
