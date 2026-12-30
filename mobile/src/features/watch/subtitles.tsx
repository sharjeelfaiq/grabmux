import { useAppStore } from '@shared/ui/app/app-store'
import { subtitleAt } from '@shared/ui/watch/subtitle-lines'
import { useSubtitleStore } from '@shared/ui/watch/subtitle-store'
import { useEventListener } from 'expo'
import type { VideoPlayer } from 'expo-video'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { ON_PICTURE, RADIUS, TAG } from '../../ui/colours'
import { lineRoom } from '../../ui/letters'
import { Text } from '../../ui/text'

/** The letter size of the phone is added to it. */
const SIZE = { small: 15, normal: 18, large: 23 }
/** Longer lines are hard to read. */
const MOST_LETTERS = 42
const PADDING = 12

/** What is being said, for the second that is on the picture. */
export function Subtitles({ player }: { player: VideoPlayer }) {
  const lines = useSubtitleStore((state) => state.lines)
  const size = SIZE[useAppStore((state) => state.settings?.subtitleSize) ?? 'normal']
  const { fontScale } = useWindowDimensions()
  const [width, setWidth] = useState(0)
  const [seconds, setSeconds] = useState(() => player.currentTime)
  useEventListener(player, 'timeUpdate', ({ currentTime }) => setSeconds(currentTime))
  const letters = Math.floor((width - 2 * PADDING) / (size * fontScale * 0.5))
  const text = width > 0 && subtitleAt(lines, seconds, Math.min(letters, MOST_LETTERS))
  return (
    <View
      pointerEvents="none"
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={{ alignItems: 'center' }}
    >
      {text && (
        <View
          style={{
            paddingHorizontal: PADDING,
            paddingVertical: 4,
            borderRadius: RADIUS.medium,
            backgroundColor: TAG,
          }}
        >
          {/* Android finds out for each line whether it begins on the right. */}
          <Text
            testID="subtitle"
            style={{
              ...{ fontSize: size, lineHeight: Math.round(size * 1.45 * lineRoom(text)) },
              ...{ fontFamily: 'GoogleSans-Regular', color: ON_PICTURE, textAlign: 'center' },
            }}
          >
            {text}
          </Text>
        </View>
      )}
    </View>
  )
}
