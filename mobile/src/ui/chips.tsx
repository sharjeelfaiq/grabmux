import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { useWindowDimensions, View, type HostInstance, type PressableProps } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { CHIP_GAP, chipsThatFit } from './chips-that-fit'
import { RADIUS, useColours } from './colours'
import { Ground, Pressable } from './pressable'
import { Text } from './text'
import { useUnfolded } from './unfolded'

interface ChipsProps<T> {
  /** Names the group for screen readers. */
  label: string
  choices: readonly { value: T; label: string }[]
  /** Null while none is chosen. */
  chosen: T | null
  onChange: (value: T) => void
}

/** Words that change what is below them. More than two lines of them are behind one that says how many. */
export function Chips<T>(props: ChipsProps<T>) {
  const { width, fontScale } = useWindowDimensions()
  // They are measured again when the phone is turned, and when the words or their size change.
  const key = [width, fontScale, ...props.choices.map(({ label }) => label)].join()
  return <Measured key={key} {...props} fontScale={fontScale} />
}

const HEIGHT = 32
const TICK = { width: 14, gap: 8 }
/** Enough for "100 more". */
const MORE = 96

function Measured<T>(props: ChipsProps<T> & { fontScale: number }) {
  const { label, choices, chosen, onChange, fontScale } = props
  const [isOpen, setIsOpen] = useUnfolded()
  const [sizes, setSizes] = useState<{ room: number; widths: number[] } | null>(null)
  const line = useRef<HostInstance>(null)
  const chips = useRef<(HostInstance | null)[]>([])
  const at = choices.findIndex(({ value }) => value === chosen)
  // React Native answers at once, so nobody sees more than two lines before that.
  const measure = () => {
    if (sizes) return
    const widths: number[] = []
    chips.current.forEach((chip, index) =>
      chip?.measureInWindow((_x, _y, width) => {
        widths[index] = index === at ? width - TICK.width - TICK.gap : width
      }),
    )
    line.current?.measureInWindow((_x, _y, room) => {
      if (room > 0 && widths.length === choices.length) setSizes({ room, widths })
    })
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Once. The key above begins it again.
  useLayoutEffect(measure, [])
  const shown =
    sizes &&
    chipsThatFit(
      sizes.widths.map((width, index) => (index === at ? width + TICK.width + TICK.gap : width)),
      sizes.room,
      MORE * fontScale,
      at,
    )
  const hidden = shown ? choices.length - shown.length : 0
  return (
    <View
      ref={line}
      onLayout={measure}
      accessibilityLabel={label}
      style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: CHIP_GAP }}
    >
      {choices.map(
        ({ value, label: words }, index) =>
          (isOpen || !shown || shown.includes(index)) && (
            <Chip
              key={words}
              ref={(chip) => void (chips.current[index] = chip)}
              isOn={index === at}
              accessibilityState={{ selected: index === at }}
              onPress={() => onChange(value)}
            >
              {words}
            </Chip>
          ),
      )}
      {hidden > 0 && (
        <Chip accessibilityState={{ expanded: isOpen }} onPress={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Show fewer' : `${hidden} more`}
        </Chip>
      )}
    </View>
  )
}

interface ChipProps extends Omit<PressableProps, 'children' | 'style'> {
  ref?: Ref<HostInstance>
  isOn?: boolean
  children: ReactNode
}

function Chip({ isOn, children, ...others }: ChipProps) {
  const colours = useColours()
  return (
    <Pressable
      accessibilityRole="button"
      isDrawnInside
      style={{ minHeight: 48, maxWidth: '100%', justifyContent: 'center' }}
      {...others}
    >
      <Ground
        radius={isOn ? HEIGHT / 2 : RADIUS.medium}
        pressedRadius={RADIUS.small}
        style={{
          minHeight: HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          gap: TICK.gap,
          paddingHorizontal: 14,
          paddingVertical: 4,
          borderWidth: 1,
          borderColor: isOn ? colours.chosen : colours.input,
          backgroundColor: isOn ? colours.chosen : undefined,
        }}
      >
        {isOn && (
          <Svg width={TICK.width} height={11} viewBox="0 0 14 11">
            <Path
              d="M1.5 5.5 5 9l7.5-7.5"
              fill="none"
              stroke={colours.foreground}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        )}
        <Text isBold size="small" style={{ flexShrink: 1 }}>
          {children}
        </Text>
      </Ground>
    </Pressable>
  )
}
