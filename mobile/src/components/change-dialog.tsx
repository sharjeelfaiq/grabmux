import { qualityName } from '@shared/quality'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/change-store'
import { CONTAINER_CHOICES, generalChoices, qualityValue } from '@shared/ui/settings-choices'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { Dialog } from '../ui/dialog'
import { Card, Lines } from '../ui/layout'
import { Select } from '../ui/select'
import { Alert, Text } from '../ui/text'
import { FormatPicker } from './format-picker'
import { QualityPicker } from './quality-picker'
import { SubtitlePicker } from './subtitle-picker'

/** Another quality or format for videos in the queue. */
export function ChangeDialog() {
  const choices = useChangeStore()
  const { target, problem, quality, chooseQuality, save, close } = choices
  if (!target) return null
  const { item, video } = target
  const isRunning = item?.state === 'running'
  const general = generalChoices(quality)
  return (
    <Dialog title={changeTitle(target)} onClose={close}>
      {!isRunning && video && (
        <>
          <QualityPicker video={video} choice={quality} onChange={chooseQuality} />
          <Card>
            <Lines>
              {[
                <FormatPicker key="format" video={video} choices={choices} />,
                <SubtitlePicker key="subtitles" tracks={video.subtitles} choices={choices} />,
              ]}
            </Lines>
          </Card>
        </>
      )}
      {!isRunning && !video && (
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
              chosen={choices.container}
              onChange={choices.chooseContainer}
            />
          )}
          <Text tone="muted">{CHANGE_NOTE}</Text>
        </>
      )}
      {problem && <Alert>{problem}</Alert>}
      {!isRunning && (
        <Button variant="default" onPress={() => void save()}>
          Save choice
        </Button>
      )}
      <Button onPress={close}>Close</Button>
    </Dialog>
  )
}
