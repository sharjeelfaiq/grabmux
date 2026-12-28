import type { ReactNode } from 'react'
import { View, type ViewProps } from 'react-native'
import { RADIUS, useColours } from './colours'
import { Text } from './text'

/** Things below each other with the same distance. */
export const Stack = ({ gap = 12, style, ...props }: ViewProps & { gap?: number }) => (
  <View style={[{ gap }, style]} {...props} />
)

/** Things beside each other, which go on in the next line where there is no room. */
export const Wrap = ({ gap = 8, style, ...props }: ViewProps & { gap?: number }) => (
  <View
    style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap }, style]}
    {...props}
  />
)

interface NamedProps {
  name: string
  /** For a control that does not say its name itself, like a few buttons beside each other. */
  isRead?: boolean
  children: ReactNode
}

/** A control, and above it what is chosen with it. */
export const Named = ({ name, isRead, children }: NamedProps) => (
  <Stack gap={6}>
    <Text isBold size="small" aria-hidden={!isRead}>
      {name}
    </Text>
    {children}
  </Stack>
)

/** Rows with a line between them. */
export function Lines({ children, style, ...props }: ViewProps & { children: ReactNode[] }) {
  const colours = useColours()
  const rows = children.flat().filter(Boolean)
  if (rows.length === 0) return null
  return (
    <View style={style} {...props}>
      {rows.map((row, index) => (
        <View
          key={index}
          style={index > 0 && { borderTopWidth: 1, borderTopColor: colours.border }}
        >
          {row}
        </View>
      ))}
    </View>
  )
}

/** One piece of news with its buttons. */
export function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const colours = useColours()
  return (
    <View
      style={{
        gap: 10,
        padding: 14,
        borderWidth: 1,
        borderRadius: RADIUS.large,
        borderColor: colours.border,
        backgroundColor: colours.card,
      }}
    >
      {children}
      {action && <Wrap>{action}</Wrap>}
    </View>
  )
}
