import { isAlone } from '@shared/ui/extra-choices'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/change-store'
import { Button } from '../ui/button'
import { Sheet, SheetRoom, SheetTitle } from '../ui/sheet'
import { Alert, Text } from '../ui/text'
import { ChoicePanel } from './choice-panel'
import { OnlyExtras } from './extra-picker'
import { GeneralQuality } from './general-quality'
import { PresetBar } from './preset-bar'

/** Another quality or format for videos in the queue. */
export function ChangePanel() {
  const target = useChangeStore((state) => state.target)
  return (
    target && (
      <SheetRoom>
        <ChangeSheet target={target} />
      </SheetRoom>
    )
  )
}

type Target = NonNullable<Parameters<typeof changeTitle>[0]>

function ChangeSheet({ target }: { target: Target }) {
  const choices = useChangeStore()
  const { problem, save, close } = choices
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
