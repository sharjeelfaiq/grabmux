import { useEffect } from 'react'
import { usageTexts, useUsageStore } from '@shared/ui/usage/usage-store'

/** Everything that can be sent, and what was sent last. */
export function UsageList() {
  const { usage, load } = useUsageStore()
  useEffect(() => void load(), [load])
  if (!usage) return null
  const { listTitle, list, around, sentTitle, sent, sentAround } = usageTexts(usage)
  return (
    <div className="max-w-[62ch] space-y-4">
      <Lines title={listTitle} lines={list} note={around} />
      <Lines title={sentTitle} lines={sent} note={sentAround} />
    </div>
  )
}

interface LinesProps {
  title: string
  lines: readonly string[]
  note: string
}

const Lines = ({ title, lines, note }: LinesProps) => (
  <section aria-label={title} className="space-y-1.5">
    <h3 className="font-semibold">{title}</h3>
    {lines.length > 0 && (
      <ul className="list-disc space-y-1 pl-5">
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    )}
    <p className="wrap-anywhere text-muted-foreground">{note}</p>
  </section>
)
