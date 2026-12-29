import { ChoicePanel } from '@/features/video/choice-panel'
import { OnlyExtras } from '@/features/video/extra-picker'
import { GeneralQuality } from '@/features/video/general-quality'
import { PresetBar } from '@/features/video/preset-bar'
import { Button } from '@/ui/button'
import { Panel } from '@/ui/panel'
import { isAlone } from '@shared/ui/video/extra-choices'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/queue/change-store'

/** Another quality or format for videos in the queue. */
export function ChangePanel() {
  const choices = useChangeStore()
  const { target, problem, save, close } = choices
  if (!target) return null
  const title = changeTitle(target)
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
        title={title}
        video={target.video}
        choices={choices}
        hasSubtitles
        hasSeveralParts={false}
        onClose={close}
        footer={footer}
      />
    )
  }
  return (
    <Panel title={title} onClose={close} footer={footer}>
      <PresetBar choices={choices} isGeneral />
      {isAlone(choices) ? <OnlyExtras choices={choices} /> : <GeneralQuality {...choices} />}
      <p className="text-muted-foreground">{CHANGE_NOTE}</p>
    </Panel>
  )
}
