import { qualityName } from '@shared/quality'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/change-store'
import { CONTAINER_CHOICES, generalChoices, qualityValue } from '@shared/ui/settings-choices'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { Select } from '../ui/select'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Alert, Text } from '../ui/text'
import { ChoicePanel } from './choice-panel'

/** Another quality or format for videos in the queue. */
export function ChangePanel() {
  const choices = useChangeStore()
  const { target, problem, quality, chooseQuality, save, close } = choices
  if (!target) return null
  const title = changeTitle(target)
  const general = generalChoices(quality)
  const head = (
    <SheetTitle title={title}>
      <Button isSmall onPress={close}>
        Close
      </Button>
    </SheetTitle>
  )
  const footer = (
    <>
      {problem && <Alert>{problem}</Alert>}
      <Button variant="default" onPress={() => void save()}>
        Save choice
      </Button>
    </>
  )
  const panel = { label: title, onClose: close, footer }
  if (target.video) {
    return (
      <ChoicePanel {...panel} video={target.video} choices={choices} hasSubtitles head={head} />
    )
  }
  return (
    <Sheet {...panel}>
      {head}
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
    </Sheet>
  )
}
