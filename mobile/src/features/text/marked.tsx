import { Text } from '../../ui/text'

/** A text where every second part is what was searched for. */
export const Marked = ({ parts }: { parts: readonly string[] }) =>
  parts.map((part, index) => (
    <Text key={index} isBold={index % 2 === 1}>
      {part}
    </Text>
  ))
