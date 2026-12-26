import { ChoicePanel } from '@/components/choice-panel'
import { OnlyExtras } from '@/components/extra-picker'
import { GeneralQuality } from '@/components/general-quality'
import { PresetBar } from '@/components/preset-bar'
import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { isAlone } from '@shared/ui/extra-choices'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/change-store'

/** Another quality or format for videos in the queue. */
export function ChangePanel() {
  const choices = useChangeStore()
  const { target, problem, save, close } = choices
  if (!target) return null
  const title = changeTitle(target)
  const head = (
    <PanelTitle title={title}>
      <Button onClick={close}>Close</Button>
    </PanelTitle>
  )
  const footer = (
    <>
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
      <Button variant="default" size="large" onClick={() => void save()}>
        Save choice
      </Button>
    </>
  )
  if (target.video) {
    return (
      <ChoicePanel
        label={title}
        video={target.video}
        choices={choices}
        hasSubtitles
        onClose={close}
        head={head}
        footer={footer}
      />
    )
  }
  return (
    <Panel label={title} onClose={close} footer={footer}>
      {head}
      <PresetBar choices={choices} isGeneral />
      {isAlone(choices) ? <OnlyExtras choices={choices} /> : <GeneralQuality {...choices} />}
      <p className="text-muted-foreground">{CHANGE_NOTE}</p>
    </Panel>
  )
}
