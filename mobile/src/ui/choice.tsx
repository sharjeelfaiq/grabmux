import type { ReactNode } from 'react'
import { Animated, View, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { RADIUS, useColours } from './colours'
import { useGrown } from './motion'
import { FILL } from './picture'
import { Pressable } from './pressable'
import { RowButton, useInRows } from './rows/group'
import { Text } from './text'

/** The tick that all marks and chips share. */
export const Tick = ({ colour }: { colour: string }) => (
  <Svg width={14} height={11} viewBox="0 0 14 11">
    <Path
      d="M1.5 5.5 5 9l7.5-7.5"
      fill="none"
      stroke={colour}
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
)

const MARK = { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' } as const

/** Only a drawing. The row around it is the control. What is chosen grows from the middle. */
export function Mark({ isChosen, isRound }: { isChosen: boolean; isRound: boolean }) {
  const colours = useColours()
  const { scale, opacity } = useGrown(isChosen)
  const borderRadius = isRound ? 12 : RADIUS.inner
  return (
    <View
      style={{
        ...MARK,
        borderWidth: 2,
        borderRadius,
        borderColor: isChosen ? colours.mark : colours.input,
      }}
    >
      <Animated.View
        testID="mark"
        style={{
          ...MARK,
          position: 'absolute',
          // Over the line around it.
          ...{ left: -2, top: -2 },
          borderRadius,
          backgroundColor: colours.mark,
          opacity,
          transform: [{ scale }],
        }}
      >
        {isRound ? (
          <View
            style={{
              width: 9,
              height: 9,
              borderRadius: 5,
              backgroundColor: colours['mark-foreground'],
            }}
          />
        ) : (
          <Tick colour={colours['mark-foreground']} />
        )}
      </Animated.View>
    </View>
  )
}

interface PictureMarkProps {
  isChosen: boolean
  /** It came with the press, and was not there before. */
  isNew?: boolean
}

const ON_PICTURE = { width: 26, height: 26, borderRadius: 13 } as const

/** The same on a picture, where it has to be seen on every ground. */
export function PictureMark({ isChosen, isNew }: PictureMarkProps) {
  const colours = useColours()
  const { scale, opacity } = useGrown(isChosen, isNew)
  return (
    <View
      style={{
        ...ON_PICTURE,
        borderWidth: 2,
        borderColor: '#ffffff',
        backgroundColor: 'rgba(10, 12, 11, 0.45)',
      }}
    >
      <Animated.View
        testID="picture-mark"
        style={{
          ...ON_PICTURE,
          // Over the line around it.
          ...{ position: 'absolute', left: -2, top: -2 },
          ...{ alignItems: 'center', justifyContent: 'center' },
          backgroundColor: colours.primary,
          opacity,
          transform: [{ scale }],
        }}
      >
        <Tick colour={colours['primary-foreground']} />
      </Animated.View>
    </View>
  )
}

/** Around a chosen picture. It fades in and out. */
export function PictureFrame({ isChosen, isNew }: PictureMarkProps) {
  const colours = useColours()
  const { opacity } = useGrown(isChosen, isNew)
  return (
    <Animated.View
      pointerEvents="none"
      style={{ ...FILL, borderWidth: 4, borderColor: colours.primary, opacity }}
    />
  )
}

interface ChoiceProps {
  isChosen: boolean
  onChoose: () => void
  label?: string
  /** A checkbox instead of a radio button. */
  isMany?: boolean
  children: ReactNode
  style?: ViewStyle
}

interface ChoiceWordsProps {
  name: string
  /** Beside a short name in bold. */
  facts?: string
  /** At the right, like the size of the file. With large text it goes below. */
  end: string | null
}

export function ChoiceWords({ name, facts, end }: ChoiceWordsProps) {
  const isShort = facts !== undefined
  return (
    <View
      style={{
        ...{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
        ...{ alignItems: 'center', columnGap: 10 },
      }}
    >
      <Text isBold={isShort} style={!isShort && { flexGrow: 1, flexShrink: 1, flexBasis: 130 }}>
        {name}
      </Text>
      {!!facts && <Text tone="muted">{facts}</Text>}
      {!!end && (
        <Text
          size={isShort ? 'normal' : 'small'}
          tone="muted"
          style={{ marginLeft: 'auto', fontVariant: ['tabular-nums'] }}
        >
          {end}
        </Text>
      )}
    </View>
  )
}

/** A radio button or a checkbox together with its text. All of it can be touched. In a group it is a row. */
export function Choice({ isChosen, onChoose, label, isMany, children, style }: ChoiceProps) {
  const control = {
    accessibilityRole: isMany ? 'checkbox' : 'radio',
    accessibilityState: { checked: isChosen },
    accessibilityLabel: label,
    onPress: onChoose,
  } as const
  if (useInRows()) {
    return (
      <RowButton {...control} isChosen={isChosen}>
        <Mark isChosen={isChosen} isRound={!isMany} />
        {children}
      </RowButton>
    )
  }
  return (
    <Pressable
      {...control}
      radius={RADIUS.medium}
      inset={{ x: -8 }}
      style={[
        { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 8 },
        style,
      ]}
    >
      <Mark isChosen={isChosen} isRound={!isMany} />
      {children}
    </Pressable>
  )
}
