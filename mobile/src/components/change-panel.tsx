import { isAlone } from '@shared/ui/extra-choices'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/change-store'
import { Button } from '../ui/button'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Alert, Text } from '../ui/text'
import { ChoicePanel } from './choice-panel'
import { OnlyExtras } from './extra-picker'
import { GeneralQuality } from './general-quality'
import { PresetBar } from './preset-bar'

/** Another quality or format for videos in the queue. */
export function ChangePanel() {
  const choices = useChangeStore()
  const { target, problem, save, close } = choices
  if (!target) return null
  const title = changeTitle(target)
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
      <PresetBar choices={choices} isGeneral />
      {isAlone(choices) ? <OnlyExtras choices={choices} /> : <GeneralQuality {...choices} />}
      <Text tone="muted">{CHANGE_NOTE}</Text>
    </Sheet>
  )
}
