import { createContext, use, type ReactNode, type Ref } from 'react'
import {
  View,
  type HostInstance,
  type PressableProps,
  type ViewProps,
  type ViewStyle,
} from 'react-native'
import { Beneath, RADIUS, useColours, useRaised } from '../colours'
import { Ground, Pressable } from '../pressable'
import { useRoom } from '../room'
import { Text } from '../text'

/** Whether something is one of several rows. A row that stands alone is a group of one. */
const InRows = createContext(false)
export const useInRows = (): boolean => use(InRows)
const useCorners = (): number => (useInRows() ? RADIUS.inner : RADIUS.large)

/** For a panel or a question. It has a ground of its own, whatever it was opened from. */
export const Apart = ({ children }: { children: ReactNode }) => (
  <Beneath value="toned">
    <InRows value={false}>{children}</InRows>
  </Beneath>
)

/** Rows that belong together: a small gap between them, and rounder corners around them all. */
export const Rows = ({ children, ...about }: Omit<ViewProps, 'style'>) => (
  <InRows value>
    <View {...about} style={{ gap: 2, borderRadius: RADIUS.large, overflow: 'hidden' }}>
      {children}
    </View>
  </InRows>
)

/** With a second line it is 72 high. */
const ROW = { minHeight: 56, paddingVertical: 15 }
/** An entry of a menu, which can have many. */
const LOW = { minHeight: 48, paddingVertical: 11 }
/** From the edge of a row to its words. In the largest letters, a long word on a small phone needs all the room there is. */
const useEdge = () => ({ paddingHorizontal: useRoom().width < 340 ? 12 : 16 })

interface GroupProps {
  title: string
  children: ReactNode
}

/** What belongs together, below a small heading. */
export const Group = ({ title, children }: GroupProps) => (
  <View style={{ gap: 8, paddingBottom: 10 }}>
    <Text size="small" isBold tone="muted" accessibilityRole="header" style={useEdge()}>
      {title}
    </Text>
    <Rows>{children}</Rows>
  </View>
)

/** A row with something in it that is no button itself, like a problem or what has unfolded. */
export const RowBox = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => (
  <View
    style={[
      { ...ROW, ...useEdge(), gap: 10, justifyContent: 'center' },
      { borderRadius: useCorners(), backgroundColor: useRaised() },
      style,
    ]}
  >
    <Beneath value="row">{children}</Beneath>
  </View>
)

interface RowButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  ref?: Ref<HostInstance>
  children: ReactNode
  /** Another part of the same row stands beside it and has the ground for both. */
  isPart?: boolean
  /** The choice is seen on the whole row, and not only on its mark. */
  isChosen?: boolean
  isLow?: boolean
}

/** A row that can be pressed. Then its corners get rounder. */
export function RowButton({ children, isPart, isChosen, isLow, ...others }: RowButtonProps) {
  const row = { ...(isLow ? LOW : ROW), ...useEdge() }
  const raised = useRaised()
  const { chosen } = useColours()
  const corners = useCorners()
  return (
    <Pressable
      {...others}
      isDrawnInside
      // Every page with rows scrolls.
      isInList
      style={{ flexGrow: 1, flexShrink: 1, minHeight: row.minHeight }}
    >
      <Ground
        radius={isChosen ? RADIUS.large : corners}
        pressedRadius={RADIUS.large}
        hasGround={false}
        style={{
          ...row,
          flexGrow: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          backgroundColor: isPart ? undefined : isChosen ? chosen : raised,
        }}
      >
        {children}
      </Ground>
    </Pressable>
  )
}

interface RowWordsProps {
  name: string
  note?: string | null | undefined
  /** So many lines of the name, for one that somebody else chose. */
  lines?: number
}

/** The name of a row, and below it what is chosen or what it means. */
export const RowWords = ({ name, note, lines }: RowWordsProps) => (
  <View style={{ flex: 1 }}>
    <Text isBold numberOfLines={lines}>
      {name}
    </Text>
    {!!note && (
      <Text size="small" tone="muted">
        {note}
      </Text>
    )}
  </View>
)

/** A row of two parts with a line between them: the first opens a page, and the other works at once. */
export function RowPair({ children, control }: { children: ReactNode; control: ReactNode }) {
  const colours = useColours()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: useCorners(),
        backgroundColor: useRaised(),
      }}
    >
      {children}
      <View style={{ width: 1, height: 32, backgroundColor: colours.border }} />
      <View style={useEdge()}>{control}</View>
    </View>
  )
}
