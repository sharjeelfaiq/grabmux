import type { ReactElement } from 'react'
import { Text } from '../../ui/text'

/** A text where every second part is what was searched for. The words around it say where a line begins. */
export const marked = (parts: readonly string[]): ReactElement[] =>
  parts.map((part, index) => (
    <Text key={index} isBold={index % 2 === 1}>
      {part}
    </Text>
  ))
