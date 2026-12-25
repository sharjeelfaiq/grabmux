import type { Video } from '@shared/api'
import { missingResolutionMessage, type QualityChoice } from '@shared/quality'
import { heldBackText, READ_WITHOUT_SIGN_IN } from '@shared/ui/held-back'
import { soundNote } from '@shared/ui/settings-choices'
import { estimatedBytes, shownResolution, sizeText } from '@shared/ui/size-text'
import { useVideoStore } from '@shared/ui/video-store'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Choice } from '../ui/choice'
import { useColours } from '../ui/colours'
import { Card, Lines, Stack } from '../ui/layout'
import { Select } from '../ui/select'
import { Status, Text } from '../ui/text'

interface QualityPickerProps {
  video: Video
  choice: QualityChoice
  onChange: (choice: QualityChoice) => void
}

export function QualityPicker({ video, choice, onChange }: QualityPickerProps) {
  const { qualities, compatible, audio, hasPicture } = video
  const { wanted, used } = shownResolution(video, choice)
  const best = qualities[0]
  const option = (kind: QualityChoice['kind'], next: QualityChoice) => ({
    isChosen: choice.kind === kind,
    onChoose: () => onChange(next),
  })
  const audioBytes =
    audio && (choice.kind === 'audio' ? estimatedBytes(video, choice) : audio.estimatedBytes)

  return (
    <Stack gap={8}>
      <Text isBold accessibilityRole="header">
        Quality
      </Text>
      <Card accessibilityRole="radiogroup" accessibilityLabel="Quality">
        <Lines>
          {[
            hasPicture && (
              <Quality
                key="compatible"
                {...option('compatible', { kind: 'compatible' })}
                name="Plays anywhere"
                note={compatible?.label}
                size={sizeText(compatible?.estimatedBytes)}
              />
            ),
            hasPicture && (
              <Quality
                key="best"
                {...option('best', { kind: 'best' })}
                name="Best quality"
                note={best?.label}
                size={sizeText(best?.estimatedBytes)}
              />
            ),
            used !== undefined && (
              <Quality
                key="resolution"
                {...option('resolution', { kind: 'resolution', resolution: used })}
                name="Choose a resolution"
              >
                {choice.kind === 'resolution' && (
                  <Select
                    label="Resolution"
                    value={used}
                    onChange={(resolution) => onChange({ kind: 'resolution', resolution })}
                    options={qualities.map(({ resolution, label, estimatedBytes }) => ({
                      value: resolution,
                      label: `${label} (${sizeText(estimatedBytes)})`,
                    }))}
                  />
                )}
              </Quality>
            ),
            audio && (
              <Quality
                key="audio"
                {...option('audio', { kind: 'audio' })}
                name="Audio only"
                note={soundNote(choice)}
                size={sizeText(audioBytes)}
              />
            ),
          ]}
        </Lines>
      </Card>
      {choice.kind === 'resolution' && used !== undefined && used !== wanted && (
        <Status>{missingResolutionMessage(wanted, used)}</Status>
      )}
      {!hasPicture && <Status>This post has photos. Grabmux saves only its sound.</Status>}
      {video.heldBack && (
        <Stack gap={8}>
          <Status>{heldBackText(video.heldBack)}</Status>
          {video.heldBack === 'signed-in' && (
            <Button variant="outline" onPress={useVideoStore.getState().readWithoutSignIn}>
              {READ_WITHOUT_SIGN_IN}
            </Button>
          )}
        </Stack>
      )}
      {video.isPartlyProtected && (
        <Text tone="muted">
          Some versions of this video are copy-protected. Grabmux does not save those, so a quality
          that you see on YouTube may be missing here.
        </Text>
      )}
    </Stack>
  )
}

interface QualityProps {
  isChosen: boolean
  onChoose: () => void
  name: string
  note?: string
  size?: string
  children?: ReactNode
}

function Quality({ isChosen, onChoose, name, note, size, children }: QualityProps) {
  const colours = useColours()
  return (
    <View
      style={{
        paddingHorizontal: 14,
        backgroundColor: isChosen ? colours['signal-pale'] : undefined,
      }}
    >
      <Choice
        isChosen={isChosen}
        onChoose={onChoose}
        label={[name, note, size].filter(Boolean).join(', ')}
      >
        <Text style={{ flex: 1 }}>
          {name}
          {note && (
            <Text size="small" tone="muted">
              {'  '}
              {note}
            </Text>
          )}
        </Text>
        {size && <Text>{size}</Text>}
      </Choice>
      {children && <View style={{ paddingBottom: 12, paddingLeft: 32 }}>{children}</View>}
    </View>
  )
}
