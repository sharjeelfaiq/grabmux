import { isAlone } from '@shared/ui/video/extra-choices'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/queue/change-store'
import { Button } from '../../ui/button'
import { Sheet, SheetTitle } from '../../ui/above/sheet'
import { SheetRoom } from '../../ui/above/sheet-room'
import { Alert, Text } from '../../ui/text'
import { ChoicePanel } from '../video/choice-panel'
import { OnlyExtras } from '../video/extra-picker'
import { GeneralQuality } from '../video/general-quality'
import { PresetBar } from '../video/preset-bar'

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
  const head = <SheetTitle title={title} onClose={close} />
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
