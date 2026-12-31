import { createContext, use, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import {
  Animated,
  Pressable as Native,
  View,
  type GestureResponderEvent,
  type HostInstance,
  type PressableProps,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import { ON_PICTURE, PRESSED_PICTURE, RADIUS, TAG, useColours } from './colours'
import { hasMotion, timing, useSprung } from './motion'
import { Text } from './text'

/** As much of the colour of the words lies over what is pressed. */
const SHARE = 0.1
/** Android waits this long too where a finger may only want to scroll, so that nothing flickers. */
const LIST_DELAY_MS = 90
/** A finger that went so far wanted to scroll. A list that is too short for it does not take the finger away. */
const FAR = 24
const RING = 2

interface AnswerProps {
  radius?: number
  /** Its corners while it is pressed, for a button. */
  pressedRadius?: number
  /** What it lies on: the yellow, the opposite colour of the page, a picture, or anything else. */
  ground?: 'page' | 'signal' | 'dark' | 'picture'
  /** So much smaller than what a finger can touch, or larger with a minus. */
  inset?: number | { x?: number; y?: number }
  /** The outline for a keyboard goes around it, for what has a ground of its own. */
  hasGround?: boolean
}

interface Props extends PressableProps, AnswerProps {
  ref?: Ref<HostInstance>
  /** A part inside has the <Answer>, because it looks smaller than it can be touched. */
  isDrawnInside?: boolean
  /** Something else answers at once, like the film that stops. */
  isQuiet?: boolean
  /** In a long list. */
  isInList?: boolean
}

const PressState = createContext({ isPressed: false, isFocused: false, isQuiet: false })

/** Everything that can be pressed. It answers a finger at once, and shows a keyboard where it is. */
export function Pressable(props: Props) {
  const {
    radius,
    pressedRadius,
    ground,
    inset,
    hasGround,
    isDrawnInside,
    isQuiet = false,
    isInList,
    ...rest
  } = props
  const { children, onFocus, onBlur, onPress, onTouchStart, ...others } = rest
  const began = useRef<GestureResponderEvent['nativeEvent']>(null)
  // Android gives it to a keyboard only, never to a finger.
  const [isFocused, setIsFocused] = useState(false)
  return (
    <Native
      unstable_pressDelay={isInList ? LIST_DELAY_MS : undefined}
      onFocus={(event) => {
        setIsFocused(true)
        onFocus?.(event)
      }}
      onBlur={(event) => {
        setIsFocused(false)
        onBlur?.(event)
      }}
      onTouchStart={(event) => {
        began.current = event.nativeEvent
        onTouchStart?.(event)
      }}
      onPress={
        onPress &&
        ((event) => {
          if (!isInList || !hasGone(began.current, event)) onPress(event)
          began.current = null
        })
      }
      {...others}
    >
      {(state) => (
        <PressState value={{ isPressed: state.pressed, isFocused, isQuiet }}>
          {typeof children === 'function' ? children(state) : children}
          {!isDrawnInside && <Answer {...{ radius, pressedRadius, ground, inset, hasGround }} />}
        </PressState>
      )}
    </Native>
  )
}

/**
 * A link among other words. It stays a part of their text, so that all of it can be selected. No layer can lie over
 * it there, so it gets a ground while a finger is on it.
 */
export function TextLink({ onPress, children }: { onPress: () => void; children: ReactNode }) {
  const colours = useColours()
  const [isPressed, setIsPressed] = useState(false)
  return (
    <Text
      accessibilityRole="link"
      onPress={onPress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      style={{
        textDecorationLine: 'underline',
        ...(isPressed && { backgroundColor: colours.chosen }),
      }}
    >
      {children}
    </Text>
  )
}

/** Whether the finger is far from where it came down. A screen reader and a keyboard have no finger. */
function hasGone(from: GestureResponderEvent['nativeEvent'] | null, event?: GestureResponderEvent) {
  const to = event?.nativeEvent
  return !!from && !!to && Math.hypot(to.pageX - from.pageX, to.pageY - from.pageY) > FAR
}

/** What is drawn inside something that can be pressed may answer too. */
export const useIsPressed = (): boolean => use(PressState).isPressed

/** The corners get smaller at once under a finger, and spring back when it goes. */
const useShape = (radius: number, pressedRadius: number): Animated.Value =>
  useSprung(useIsPressed() && hasMotion() ? pressedRadius : radius)

interface GroundProps extends Omit<AnswerProps, 'inset'> {
  radius: number
  pressedRadius: number
  style: ViewStyle
  children: ViewProps['children']
}

/** What a button lies on. It has the same corners as the layer over it, also while they move. */
export function Ground({ radius, pressedRadius, style, children, ...answer }: GroundProps) {
  const shape = useShape(radius, pressedRadius)
  return (
    <Animated.View style={[style, { borderRadius: shape }]}>
      {children}
      <Drawn hasGround {...answer} {...{ radius, pressedRadius }} shape={{ borderRadius: shape }} />
    </Animated.View>
  )
}

/** The corners at the start and at the end of a button that has another one beside it. */
interface Ends {
  start: number
  end: number
}
const corners = <T,>(start: T, end: T) => ({
  ...{ borderTopStartRadius: start, borderBottomStartRadius: start },
  ...{ borderTopEndRadius: end, borderBottomEndRadius: end },
})

interface EndsGroundProps extends Pick<GroundProps, 'ground' | 'style' | 'children'> {
  ends: Ends
  pressedEnds: Ends
}

/** The same for a button that has another one beside it. The outline for a keyboard stays inside. */
export function EndsGround({ ends, pressedEnds, style, children, ground }: EndsGroundProps) {
  const start = useShape(ends.start, pressedEnds.start)
  const end = useShape(ends.end, pressedEnds.end)
  const shape = corners(start, end)
  return (
    <Animated.View style={[style, shape]}>
      {children}
      <Drawn {...{ ground, shape }} radius={0} outline={corners(ends.start, ends.end)} />
    </Animated.View>
  )
}

/** Lies over what is pressed, and around what a keyboard has reached. */
export function Answer(props: AnswerProps) {
  const { radius = RADIUS.small, pressedRadius = radius } = props
  const shape = { borderRadius: useShape(radius, pressedRadius) }
  return <Drawn {...props} {...{ radius, shape }} />
}

interface DrawnProps extends AnswerProps {
  radius: number
  /** Its corners, which move. */
  shape: object
  /** The corners of the outline, where they are not all the same. */
  outline?: ViewStyle
}

function Drawn(props: DrawnProps) {
  const { radius, pressedRadius = radius, shape, ground = 'page' } = props
  const { inset = 0, hasGround = false } = props
  const { isPressed, isFocused, isQuiet } = use(PressState)
  const colours = useColours()
  const { x = 0, y = 0 } = typeof inset === 'number' ? { x: inset, y: inset } : inset
  const layer = {
    page: colours.foreground,
    signal: colours['primary-foreground'],
    dark: colours.background,
    picture: PRESSED_PICTURE,
  }[ground]
  const isOnPicture = ground === 'picture'
  const gap = hasGround ? RING * 2 : 0
  // A row has small corners, and its group may cut them rounder.
  const around = hasGround ? radius && radius + gap : Math.max(radius, pressedRadius)
  return (
    <>
      {!isQuiet && (
        <Layer
          isPressed={isPressed}
          style={{
            ...{ position: 'absolute', left: x, right: x, top: y, bottom: y },
            ...{ ...shape, backgroundColor: layer },
          }}
          opacity={isOnPicture ? 1 : SHARE}
        />
      )}
      {isFocused && (
        <View
          testID="focus-ring"
          pointerEvents="none"
          style={{
            ...{
              position: 'absolute',
              left: x - gap,
              right: x - gap,
              top: y - gap,
              bottom: y - gap,
            },
            borderWidth: RING,
            borderRadius: around,
            ...props.outline,
            borderColor: isOnPicture
              ? ON_PICTURE
              : ground === 'dark'
                ? colours.background
                : colours.ring,
          }}
        >
          {/* White alone would be lost on a bright picture. */}
          {isOnPicture && (
            <View
              style={{
                flex: 1,
                borderWidth: RING,
                borderRadius: Math.max(0, around - RING),
                borderColor: TAG,
              }}
            />
          )}
        </View>
      )}
    </>
  )
}

interface LayerProps {
  isPressed: boolean
  opacity: number
  style: object
}

/** It is there at once, and goes softly when the finger goes. */
function Layer({ isPressed, opacity, style }: LayerProps) {
  const [wasPressed, setWasPressed] = useState(isPressed)
  const [releases, setReleases] = useState(0)
  if (wasPressed !== isPressed) {
    setWasPressed(isPressed)
    if (!isPressed && hasMotion()) setReleases(releases + 1)
  }
  if (isPressed)
    return <Animated.View testID="pressed" pointerEvents="none" style={[style, { opacity }]} />
  return releases > 0 && <Fading key={releases} opacity={opacity} style={style} />
}

function Fading({ opacity, style }: { opacity: number; style: object }): ReactNode {
  const [value] = useState(() => new Animated.Value(opacity))
  useEffect(() => Animated.timing(value, { ...timing('fade'), toValue: 0 }).start(), [value])
  return (
    <Animated.View testID="released" pointerEvents="none" style={[style, { opacity: value }]} />
  )
}
