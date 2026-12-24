import type { Video } from '@shared/api'
import { missingResolutionMessage, nearestResolution, type QualityChoice } from '@shared/quality'
import { estimatedBytes, sizeText } from '@shared/ui/size-text'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Choice } from '../ui/choice'
import { useColours } from '../ui/colours'
import { Card, Lines, Stack } from '../ui/layout'
import { Select } from '../ui/select'
import { Status, Text } from '../ui/text'

/** Shown in the list before the user has picked a resolution. */
const USUAL_RESOLUTION = 1080

interface QualityPickerProps {
  video: Video
  choice: QualityChoice
  onChange: (choice: QualityChoice) => void
}

export function QualityPicker({ video, choice, onChange }: QualityPickerProps) {
  const { qualities, compatible, audio } = video
  const resolutions = qualities.map((quality) => quality.resolution)
  const wanted = choice.kind === 'resolution' ? choice.resolution : USUAL_RESOLUTION
  const used = nearestResolution(wanted, resolutions)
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
            <Quality
              key="compatible"
              {...option('compatible', { kind: 'compatible' })}
              name="Plays anywhere"
              note={compatible?.label}
              size={sizeText(compatible?.estimatedBytes)}
            />,
            <Quality
              key="best"
              {...option('best', { kind: 'best' })}
              name="Best quality"
              note={best?.label}
              size={sizeText(best?.estimatedBytes)}
            />,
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
                note="YouTube's own sound, not converted"
                size={sizeText(audioBytes)}
              />
            ),
          ]}
        </Lines>
      </Card>
      {choice.kind === 'resolution' && used !== undefined && used !== wanted && (
        <Status>{missingResolutionMessage(wanted, used)}</Status>
      )}
      {video.isPartlyProtected && (
        <Text tone="muted">
          Some versions of this video are copy-protected. Grabmux does not save those, so a quality
          that YouTube shows may be missing here.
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
