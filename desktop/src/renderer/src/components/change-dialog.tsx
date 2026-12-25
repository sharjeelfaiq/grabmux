import { FormatPicker } from '@/components/format-picker'
import { QualityPicker } from '@/components/quality-picker'
import { SubtitlePicker } from '@/components/subtitle-picker'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { RadioChoices } from '@/components/ui/radio-choices'
import { qualityName } from '@shared/quality'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/change-store'
import { CONTAINER_CHOICES, generalChoices, qualityValue } from '@shared/ui/settings-choices'

/** Another quality or format for videos in the queue. */
export function ChangeDialog() {
  const choices = useChangeStore()
  const { target, problem, quality, chooseQuality, save, close } = choices
  if (!target) return null
  const { item, video } = target
  const general = generalChoices(quality)
  if (item?.state === 'running') {
    return (
      <Dialog title={changeTitle(target)} onClose={close}>
        <p className="mt-2">{problem}</p>
        <Button variant="default" className="mt-5" onClick={close}>
          Close
        </Button>
      </Dialog>
    )
  }
  return (
    <Dialog title={changeTitle(target)} onClose={close}>
      <div className="mt-4 space-y-4">
        {video ? (
          <>
            <QualityPicker video={video} choice={quality} onChange={chooseQuality} />
            <div className="divide-y divide-border rounded-md border border-border bg-card">
              <FormatPicker video={video} choices={choices} />
              <SubtitlePicker tracks={video.subtitles} choices={choices} />
            </div>
          </>
        ) : (
          <>
            <NativeSelect
              aria-label="Quality"
              className="min-h-10"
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
            {(quality.kind === 'best' || quality.kind === 'resolution') && (
              <RadioChoices
                label="File type"
                choices={CONTAINER_CHOICES}
                chosen={choices.container}
                onChange={choices.chooseContainer}
              />
            )}
            <p className="text-muted-foreground">{CHANGE_NOTE}</p>
          </>
        )}
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="default" onClick={() => void save()}>
          Save choice
        </Button>
        <Button onClick={close}>Close</Button>
      </div>
    </Dialog>
  )
}
