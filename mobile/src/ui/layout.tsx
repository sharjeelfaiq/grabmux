import type { ReactNode } from 'react'
import { View, type ViewProps } from 'react-native'
import { useColours } from './colours'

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

export function Card({ style, ...props }: ViewProps) {
  const colours = useColours()
  return (
    <View
      style={[
        {
          borderWidth: 1,
          borderRadius: 4,
          overflow: 'hidden',
          borderColor: colours.border,
          backgroundColor: colours.card,
        },
        style,
      ]}
      {...props}
    />
  )
}

/** Rows with a line between them. */
export function Lines({ children, ...props }: ViewProps & { children: ReactNode[] }) {
  const colours = useColours()
  const rows = children.flat().filter(Boolean)
  return (
    <View {...props}>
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
