import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { useColours } from '../../ui/colours'
import { moveNext } from '../../ui/motion'
import { Pressable } from '../../ui/pressable'
import { AWAY, Handle, Line, SLIDER, useDragged } from '../../ui/slider'
import { Text } from '../../ui/text'
import type { QualityStep } from './quality-steps'

/** The first and the last stop are in the middle of the round ends of the line. */
const END = SLIDER.line / 2
const DOT = 4
/** So much room the word of a stop needs, at the usual size of the letters. */
const WORD = { width: 46, height: 36 }

interface QualityLineProps {
  steps: QualityStep[]
  onChoose: (step: QualityStep) => void
}

/** A finger runs along it, from the sound to the best picture. It stops only where the video has something. */
export function QualityLine({ steps, onChoose }: QualityLineProps) {
  const colours = useColours()
  const { fontScale } = useWindowDimensions()
  const word = { width: WORD.width * fontScale, height: WORD.height * Math.max(fontScale, 1) }
  const [width, setWidth] = useState(0)
  /** Where the finger is, until it is lifted. */
  const [held, setHeld] = useState<number | null>(null)
  const last = steps.length - 1
  const chosen = Math.max(
    steps.findIndex(({ isChosen }) => isChosen),
    0,
  )
  const way = Math.max(width - 2 * END, 1)
  const placeOf = (index: number) => END + (index / last) * way
  const choose = (index: number) => {
    const step = steps[Math.min(Math.max(index, 0), last)]
    if (step && !step.isChosen) onChoose(step)
  }
  const { isHeld, touches } = useDragged({
    ...{ now: placeOf(chosen), least: END, most: END + way, perPoint: 1 },
    valueAt: (x) => Math.min(Math.max(x, END), END + way),
    change: (place) => {
      const index = Math.round(((place - END) / way) * last)
      if (index !== chosen) engine.feel('step')
      setHeld(place)
      choose(index)
    },
    end: () => {
      // From the finger to the stop that is the nearest.
      moveNext()
      setHeld(null)
    },
  })
  const place = held ?? placeOf(chosen)
  const now = steps[chosen]
  const hasRoom = width / steps.length >= word.width
  return (
    <View>
      <View
        {...touches}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Quality"
        accessibilityValue={{
          text: now && [now.name, now.facts, now.size].filter(Boolean).join(', '),
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) =>
          choose(chosen + (actionName === 'increment' ? 1 : -1))
        }
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={{ height: SLIDER.height, justifyContent: 'center', opacity: width > 0 ? 1 : 0 }}
      >
        <View pointerEvents="none" style={{ height: SLIDER.handle.height }}>
          <View style={{ position: 'absolute', top: (SLIDER.handle.height - SLIDER.line) / 2 }}>
            <Line from={0} to={place - AWAY} colour={colours.primary} isStart />
            <Line from={place + AWAY} to={width} colour={colours.track} isEnd />
            {steps.map(({ short }, index) => {
              const at = placeOf(index)
              // The handle stands there itself.
              if (Math.abs(at - place) < AWAY + DOT) return null
              return (
                <View
                  key={short}
                  style={{
                    ...{ position: 'absolute', left: at - DOT / 2, top: (SLIDER.line - DOT) / 2 },
                    ...{ width: DOT, height: DOT, borderRadius: DOT / 2 },
                    backgroundColor: at < place ? colours['primary-foreground'] : colours.primary,
                  }}
                />
              )
            })}
          </View>
          <View style={{ position: 'absolute', left: place - SLIDER.handle.width / 2 }}>
            <Handle isHeld={isHeld} />
          </View>
        </View>
      </View>
      {/* The line itself says all of it to a screen reader. */}
      <View importantForAccessibility="no-hide-descendants" style={{ height: word.height }}>
        {width > 0 &&
          steps.map((step, index) => {
            const isFirst = index === 0
            if (!hasRoom && !isFirst && index !== last) return null
            return (
              <Pressable
                key={step.short}
                onPress={() => {
                  moveNext()
                  choose(index)
                }}
                hitSlop={{ bottom: 6 }}
                style={{
                  ...{
                    position: 'absolute',
                    height: word.height,
                    minWidth: word.width,
                    paddingTop: 4,
                  },
                  ...(isFirst
                    ? { left: 0 }
                    : index === last
                      ? { right: 0, alignItems: 'flex-end' }
                      : { left: placeOf(index) - word.width / 2, alignItems: 'center' }),
                }}
              >
                <Text
                  size="small"
                  isBold={index === chosen}
                  tone={index === chosen ? 'normal' : 'muted'}
                  numberOfLines={1}
                >
                  {step.short}
                </Text>
              </Pressable>
            )
          })}
      </View>
    </View>
  )
}
