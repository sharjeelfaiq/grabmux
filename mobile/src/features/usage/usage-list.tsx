import { usageTexts, useUsageStore } from '@shared/ui/usage/usage-store'
import { useEffect } from 'react'
import { Stack } from '../../ui/layout'
import { Text } from '../../ui/text'

/** Everything that can be sent, and what was sent last. */
export function UsageList() {
  const { usage, load } = useUsageStore()
  useEffect(() => void load(), [load])
  if (!usage) return null
  const { listTitle, list, around, sentTitle, sent, sentAround } = usageTexts(usage)
  return (
    <Stack gap={20}>
      <Lines title={listTitle} lines={list} note={around} />
      <Lines title={sentTitle} lines={sent} note={sentAround} />
    </Stack>
  )
}

interface LinesProps {
  title: string
  lines: readonly string[]
  note: string
}

const Lines = ({ title, lines, note }: LinesProps) => (
  <Stack gap={6}>
    <Text isBold accessibilityRole="header">
      {title}
    </Text>
    {lines.map((line, index) => (
      <Text key={index}>{line}</Text>
    ))}
    <Text size="small" tone="muted">
      {note}
    </Text>
  </Stack>
)
