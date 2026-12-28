import { formatDuration } from '@shared/common/format-duration'
import { useState } from 'react'
import { Animated, useWindowDimensions, View } from 'react-native'
import { ON_PICTURE, useColours } from '../../ui/colours'
import { useSprung } from '../../ui/motion'
import { useDragged, Value } from '../../ui/slider'
import { Text } from '../../ui/text'

/** How far one step of a screen reader goes, in seconds. */
const STEP = 5
/** With less room for each letter, the times stand below the line. */
const NARROW = 260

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

/** How far the video is. A finger can move it, and meanwhile the line and its knob are larger. */
export function PositionLine({ now, all, onSeek, onDrag, isOnPicture }: PositionLineProps) {
  const colours = useColours()
  const window = useWindowDimensions()
  const isTight = window.width / window.fontScale < NARROW
  /** Where the finger is, until it is lifted. */
  const [wanted, setWanted] = useState<number | null>(null)
  const [width, setWidth] = useState(0)
  const follow = (wanted: number | null) => {
    setWanted(wanted)
    onDrag?.(wanted)
  }
  const perPoint = width > 0 ? all / width : 0
  const { isHeld, touches } = useDragged({
    ...{ now, least: 0, most: all, perPoint },
    valueAt: (x) => Math.min(Math.max(x * perPoint, 0), all),
    change: follow,
    end: (value) => {
      follow(null)
      if (value !== null) onSeek(value)
    },
  })
  const place = Math.min(Math.max(wanted ?? now, 0), all)
  const share = all > 0 ? place / all : 0
  const texts = { now: formatDuration(place), all: formatDuration(all) }
  const thick = useSprung(isHeld ? 2 : 1)
  const knob = useSprung(isHeld ? 1.5 : 1)
  return (
    <View
      style={{
        ...{ paddingHorizontal: 12 },
        ...(!isTight && { flexDirection: 'row', alignItems: 'center', gap: 16 }),
      }}
    >
      <View
        {...touches}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Position"
        accessibilityValue={{ text: `${texts.now} of ${texts.all}` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) =>
          onSeek(Math.min(Math.max(now + (actionName === 'increment' ? STEP : -STEP), 0), all))
        }
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={{ minHeight: 48, justifyContent: 'center', ...(!isTight && { flex: 1 }) }}
      >
        <View pointerEvents="none">
          <Animated.View
            style={{
              ...{ height: 4, borderRadius: 2, overflow: 'hidden' },
              backgroundColor: isOnPicture ? 'rgba(255, 255, 255, 0.4)' : colours.input,
              transform: [{ scaleY: thick }],
            }}
          >
            <View
              style={{ width: `${share * 100}%`, height: 4, backgroundColor: colours.primary }}
            />
          </Animated.View>
          <Animated.View
            style={{
              ...{ position: 'absolute', left: `${share * 100}%`, top: -6, marginLeft: -8 },
              ...{ width: 16, height: 16, borderRadius: 8, backgroundColor: colours.primary },
              transform: [{ scale: knob }],
            }}
          />
        </View>
        {isHeld && (
          <Value place={share * width} width={width} isOnPicture={isOnPicture}>
            {texts.now}
          </Value>
        )}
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
