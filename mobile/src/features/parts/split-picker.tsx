import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { SPLIT_LABEL, splitChoices, WHOLE_LABEL } from '@shared/ui/parts/split-choices'
import { Choice } from '../../ui/choice'
import { Rows } from '../../ui/rows/group'
import { SwitchRow } from '../../ui/rows/line'
import { Alert, Status, Text } from '../../ui/text'

/** Saves one file for each chapter. Shows nothing for a video without chapters. */
export function SplitPicker({ video, choices }: { video: Video; choices: Choices }) {
  const split = splitChoices(video, choices)
  if (!split) return null
  return (
    <>
      <SwitchRow name={SPLIT_LABEL} note={split.note} isOn={split.isOn} onChange={split.turn} />
      {split.isOn && (
        <>
          <Rows accessibilityLabel="Chapters">
            {split.chapters.map(({ key, title, length, isChosen, toggle }) => (
              <Choice key={key} isMany isChosen={isChosen} onChoose={toggle}>
                <Text style={{ flex: 1 }}>{title}</Text>
                <Text size="small" tone="muted">
                  {length}
                </Text>
              </Choice>
            ))}
          </Rows>
          <Rows>
            <Choice isMany isChosen={split.keepsWhole} onChoose={split.keepWhole}>
              <Text style={{ flex: 1 }}>{WHOLE_LABEL}</Text>
            </Choice>
          </Rows>
          {split.problem && <Alert>{split.problem}</Alert>}
          {split.summary && <Status>{split.summary}</Status>}
        </>
      )}
    </>
  )
}
