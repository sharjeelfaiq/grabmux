import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/choices'
import { SPLIT_LABEL, splitChoices, WHOLE_LABEL } from '@shared/ui/split-choices'
import { View } from 'react-native'
import { Choice } from '../ui/choice'
import { Lines } from '../ui/layout'
import { Switch } from '../ui/switch'
import { Alert, Status, Text } from '../ui/text'

/** Saves one file for each chapter. Shows nothing for a video without chapters. */
export function SplitPicker({ video, choices }: { video: Video; choices: Choices }) {
  const split = splitChoices(video, choices)
  if (!split) return null
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <View style={{ flex: 1 }}>
          <Text isBold>{SPLIT_LABEL}</Text>
          <Text size="small" tone="muted">
            {split.note}
          </Text>
        </View>
        <Switch label={SPLIT_LABEL} isOn={split.isOn} onChange={split.turn} />
      </View>
      {split.isOn && (
        <>
          <Lines accessibilityLabel="Chapters">
            {split.chapters.map(({ key, title, length, isChosen, toggle }) => (
              <Choice key={key} isMany isChosen={isChosen} onChoose={toggle}>
                <Text style={{ flex: 1 }}>{title}</Text>
                <Text size="small" tone="muted">
                  {length}
                </Text>
              </Choice>
            ))}
          </Lines>
          <Choice isMany isChosen={split.keepsWhole} onChoose={split.keepWhole}>
            <Text style={{ flex: 1 }}>{WHOLE_LABEL}</Text>
          </Choice>
          {split.problem && <Alert>{split.problem}</Alert>}
          {split.summary && <Status>{split.summary}</Status>}
        </>
      )}
    </>
  )
}
