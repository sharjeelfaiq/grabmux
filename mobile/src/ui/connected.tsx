import { useLayoutEffect, useRef, useState, type Ref } from 'react'
import { View, type HostInstance } from 'react-native'
import { Choice } from './choice'
import { RADIUS, useColours, useRaised } from './colours'
import { EndsGround, Pressable } from './pressable'
import { Rows } from './rows/group'
import { Text } from './text'
import { useRoom } from './room'

interface ConnectedProps<T> {
  /** Names the group for screen readers. */
  label: string
  choices: readonly { value: T; label: string }[]
  chosen: T
  onChange: (value: T) => void
}

/** More than so many are always rows below each other. */
const MOST = 5
/** With more room the buttons would only get further apart. */
export const CONNECTED = { height: 40, maxWidth: 480 } as const

/** One of a few short choices, as buttons that touch each other. What does not fit on one line is a row for each. */
export function Connected<T>(props: ConnectedProps<T>) {
  const { width, fontScale } = useRoom()
  // It is measured again when the phone is turned, and when the words or their size change.
  const key = [width, fontScale, ...props.choices.map(({ label }) => label)].join()
  return <Measured key={key} {...props} />
}

function Measured<T>({ label, choices, chosen, onChange }: ConnectedProps<T>) {
  const [isTight, setIsTight] = useState(choices.length > MOST)
  const line = useRef<HostInstance>(null)
  const last = useRef<HostInstance>(null)
  // React Native answers at once, so nobody sees the words that do not fit.
  const measure = () =>
    line.current?.measureInWindow((left, _y, room) =>
      last.current?.measureInWindow((x, _top, width) => {
        if (room > 0 && (x < left - 1 || x + width > left + room + 1)) setIsTight(true)
      }),
    )
  useLayoutEffect(() => void measure(), [])
  const group = { accessibilityRole: 'radiogroup', accessibilityLabel: label } as const
  if (isTight) {
    return (
      <Rows {...group}>
        {choices.map(({ value, label: words }) => (
          <Choice key={words} isChosen={value === chosen} onChoose={() => onChange(value)}>
            <Text isBold style={{ flex: 1 }}>
              {words}
            </Text>
          </Choice>
        ))}
      </Rows>
    )
  }
  return (
    <View
      ref={line}
      onLayout={measure}
      {...group}
      // Else Android leaves out this view, and with it the name.
      collapsable={false}
      style={{ flexDirection: 'row', gap: 2, maxWidth: CONNECTED.maxWidth }}
    >
      {choices.map(({ value, label: words }, index) => (
        <OneOf
          key={words}
          ref={index === choices.length - 1 ? last : undefined}
          words={words}
          isFirst={index === 0}
          isLast={index === choices.length - 1}
          isChosen={value === chosen}
          onChoose={() => onChange(value)}
        />
      ))}
    </View>
  )
}

interface OneOfProps {
  ref: Ref<HostInstance> | undefined
  words: string
  isFirst: boolean
  isLast: boolean
  isChosen: boolean
  onChoose: () => void
}

/** The chosen one is round at both ends. The others are round only where the group ends. */
function OneOf({ ref, words, isFirst, isLast, isChosen, onChoose }: OneOfProps) {
  const colours = useColours()
  const raised = useRaised()
  const round = CONNECTED.height / 2
  const ends = (inner: number) => ({
    start: isFirst ? round : inner,
    end: isLast ? round : inner,
  })
  return (
    <Pressable
      ref={ref}
      accessibilityRole="radio"
      accessibilityState={{ checked: isChosen }}
      onPress={onChoose}
      isDrawnInside
      style={{ flexGrow: 1, minHeight: 48, justifyContent: 'center' }}
    >
      <EndsGround
        ends={ends(isChosen ? round : RADIUS.small)}
        pressedEnds={ends(RADIUS.inner)}
        ground={isChosen ? 'dark' : 'page'}
        style={{
          minHeight: CONNECTED.height,
          alignItems: 'center',
          justifyContent: 'center',
          // The room that is left is shared between them.
          paddingHorizontal: 6,
          backgroundColor: isChosen ? colours.foreground : raised,
        }}
      >
        <Text isBold size="tile" tone={isChosen ? 'onChosen' : 'normal'}>
          {words}
        </Text>
      </EndsGround>
    </Pressable>
  )
}
