import { ChoicePanel } from '@/components/choice-panel'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { RadioChoices } from '@/components/ui/radio-choices'
import { qualityName } from '@shared/quality'
import { CHANGE_NOTE, changeTitle, useChangeStore } from '@shared/ui/change-store'
import { CONTAINER_CHOICES, generalChoices, qualityValue } from '@shared/ui/settings-choices'

/** Another quality or format for videos in the queue. */
export function ChangePanel() {
  const choices = useChangeStore()
  const { target, problem, quality, chooseQuality, save, close } = choices
  if (!target) return null
  const title = changeTitle(target)
  const general = generalChoices(quality)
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
      {(quality.kind === 'best' || quality.kind === 'resolution') && (
        <RadioChoices
          label="File type"
          choices={CONTAINER_CHOICES}
          chosen={choices.container}
          onChange={choices.chooseContainer}
        />
      )}
      <p className="text-muted-foreground">{CHANGE_NOTE}</p>
    </Panel>
  )
}
