import { useEffect, useRef, useState } from 'react'
import { Animated, View } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { useColours } from '../../ui/colours'
import { hasMotion, timing } from '../../ui/motion'
import { Text } from '../../ui/text'
import type { QualityStep } from './quality-steps'

const KNOB = 32
const LINE = 12
/** So much room the words of a stop need. */
const WORD = 46

interface QualityLineProps {
  steps: QualityStep[]
  onChoose: (step: QualityStep) => void
}

/** A finger runs along it, from the sound to the best picture. It stops only where the video has something. */
export function QualityLine({ steps, onChoose }: QualityLineProps) {
  const colours = useColours()
  const [width, setWidth] = useState(0)
  const [knob] = useState(() => new Animated.Value(0))
  const line = useRef({ from: 0, isHeld: false, isPlaced: false })
  const last = steps.length - 1
  const chosen = Math.max(
    steps.findIndex(({ isChosen }) => isChosen),
    0,
  )
  const way = Math.max(width - KNOB, 1)
  const placeOf = (index: number) => (last > 0 ? (index / last) * way : 0)
  const rest = placeOf(chosen)
  useEffect(() => {
    const { isHeld, isPlaced } = line.current
    if (width === 0 || isHeld) return
    line.current.isPlaced = true
    if (isPlaced && hasMotion()) {
      Animated.timing(knob, { toValue: rest, ...timing('short', 'comes') }).start()
    } else knob.setValue(rest)
  }, [knob, rest, width])

  const choose = (index: number) => {
    const step = steps[Math.min(Math.max(index, 0), last)]
    if (!step || step.isChosen) return
    engine.feel('pass')
    onChoose(step)
  }
  const follow = (x: number) => {
    const place = Math.min(Math.max(x - KNOB / 2, 0), way)
    knob.setValue(place)
    choose(Math.round((place / way) * last))
  }
  const letGo = () => {
    line.current.isHeld = false
    if (hasMotion()) Animated.timing(knob, { toValue: rest, ...timing('short', 'comes') }).start()
    else knob.setValue(rest)
  }
  const now = steps[chosen]
  const hasRoom = width / steps.length >= WORD
  return (
    <View>
      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={({ nativeEvent: { locationX, pageX } }) => {
          line.current.from = pageX - locationX
          line.current.isHeld = true
          follow(locationX)
        }}
        onResponderMove={({ nativeEvent: { pageX } }) => follow(pageX - line.current.from)}
        onResponderRelease={letGo}
        onResponderTerminate={letGo}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Quality"
        accessibilityValue={{ text: now && [now.name, now.facts, now.size].join(', ') }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) =>
          choose(chosen + (actionName === 'increment' ? 1 : -1))
        }
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={{ minHeight: 48, justifyContent: 'center' }}
      >
        <View pointerEvents="none" style={{ opacity: width === 0 ? 0 : 1 }}>
          <View
            style={{
              height: LINE,
              borderRadius: LINE / 2,
              overflow: 'hidden',
              backgroundColor: colours['muted-hover'],
            }}
          >
            <Animated.View
              style={{
                height: LINE,
                width,
                marginLeft: -width + KNOB / 2,
                backgroundColor: colours.primary,
                transform: [{ translateX: knob }],
              }}
            />
          </View>
          {steps.map(({ short }, index) => (
            <View
              key={short}
              style={{
                position: 'absolute',
                top: LINE / 2 - 2,
                left: placeOf(index) + KNOB / 2 - 2,
                width: 4,
                height: 4,
                borderRadius: 2,
                backgroundColor: index <= chosen ? colours['primary-foreground'] : colours.input,
              }}
            />
          ))}
          <Animated.View
            style={{
              position: 'absolute',
              top: (LINE - KNOB) / 2,
              width: KNOB,
              height: KNOB,
              borderRadius: KNOB / 2,
              borderWidth: 9,
              borderColor: colours.foreground,
              backgroundColor: colours.primary,
              transform: [{ translateX: knob }],
            }}
          />
        </View>
      </View>
      <View importantForAccessibility="no-hide-descendants" style={{ height: 20 }}>
        {width > 0 &&
          steps.map(({ short }, index) => {
            const isEnd = index === 0 || index === last
            if (!hasRoom && !isEnd) return null
            return (
              <Text
                key={short}
                size="small"
                isBold={index === chosen}
                tone={index === chosen ? 'normal' : 'muted'}
                maxFontSizeMultiplier={1.2}
                style={{
                  position: 'absolute',
                  width: 60,
                  ...(index === 0
                    ? { left: 0 }
                    : index === last
                      ? { right: 0, textAlign: 'right' }
                      : { left: placeOf(index) + KNOB / 2 - 30, textAlign: 'center' }),
                }}
              >
                {short}
              </Text>
            )
          })}
      </View>
    </View>
  )
}
