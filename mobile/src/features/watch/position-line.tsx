import { formatDuration } from '@shared/common/format-duration'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { ON_PICTURE, useColours } from '../../ui/colours'
import { Tag } from '../../ui/picture'
import { Text } from '../../ui/text'

/** How far one step of a screen reader goes, in seconds. */
const STEP = 5

interface PositionLineProps {
  /** In seconds, like the length of the video. */
  now: number
  all: number
  onSeek: (wanted: number) => void
  /** Where the finger is while it drags, and null when it is lifted. */
  onDrag?: (wanted: number | null) => void
  /** It lies on the picture of a video, whatever colours that has. */
  isOnPicture?: boolean
}

/** How far the video is. A finger can move it. */
export function PositionLine({ now, all, onSeek, onDrag, isOnPicture }: PositionLineProps) {
  const colours = useColours()
  /** Where the finger is, until it is lifted. */
  const [wanted, setWanted] = useState<number | null>(null)
  const line = useRef({ width: 1, from: 0 })
  const follow = (wanted: number | null) => {
    setWanted(wanted)
    onDrag?.(wanted)
  }
  const reach = (x: number) => Math.min(Math.max(x / line.current.width, 0), 1) * all
  const place = Math.min(Math.max(wanted ?? now, 0), all)
  const share = all > 0 ? place / all : 0
  const texts = { now: formatDuration(place), all: formatDuration(all) }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 }}>
      {/* Above the line, where the finger does not cover it. */}
      {onDrag && wanted !== null && (
        <Tag isLarge style={{ bottom: '100%', left: '50%', marginLeft: -48, marginBottom: 12 }}>
          {texts.now}
        </Tag>
      )}
      <View
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent: { locationX, pageX } }) => {
          line.current.from = pageX - locationX
          follow(reach(locationX))
        }}
        onResponderMove={({ nativeEvent: { pageX } }) => follow(reach(pageX - line.current.from))}
        onResponderRelease={({ nativeEvent: { pageX } }) => {
          follow(null)
          onSeek(reach(pageX - line.current.from))
        }}
        onResponderTerminate={() => follow(null)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Position"
        accessibilityValue={{ text: `${texts.now} of ${texts.all}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) =>
          onSeek(Math.min(Math.max(now + (actionName === 'increment' ? STEP : -STEP), 0), all))
        }
        onLayout={({ nativeEvent }) => {
          line.current.width = nativeEvent.layout.width
        }}
        style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
      >
        <View
          pointerEvents="none"
          style={{
            height: 4,
            borderRadius: 2,
            backgroundColor: isOnPicture ? 'rgba(255, 255, 255, 0.4)' : colours.input,
          }}
        >
          <View
            style={{
              width: `${share * 100}%`,
              height: 4,
              borderRadius: 2,
              backgroundColor: colours.primary,
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: `${share * 100}%`,
              top: -6,
              width: 16,
              height: 16,
              marginLeft: -8,
              borderRadius: 8,
              backgroundColor: colours.primary,
            }}
          />
        </View>
      </View>
      <Text
        size="small"
        maxFontSizeMultiplier={1.3}
        style={{ fontVariant: ['tabular-nums'], ...(isOnPicture && { color: ON_PICTURE }) }}
      >
        {texts.now} / {texts.all}
      </Text>
    </View>
  )
}
