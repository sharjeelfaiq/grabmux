import { ChoicePanel } from '@/features/video/choice-panel'
import { OnlyExtras } from '@/features/video/extra-picker'
import { GeneralQuality } from '@/features/video/general-quality'
import { PresetBar } from '@/features/video/preset-bar'
import { Button } from '@/ui/button'
import { Panel, PanelTitle } from '@/ui/panel'
import { isAlone } from '@shared/ui/video/extra-choices'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/queue/change-store'

/** Another quality or format for videos in the queue. */
export function ChangePanel() {
  const choices = useChangeStore()
  const { target, problem, save, close } = choices
  if (!target) return null
  const title = changeTitle(target)
  const head = <PanelTitle title={title} onClose={close} />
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
        hasSeveralParts={false}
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
