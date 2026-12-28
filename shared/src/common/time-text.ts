import { formatDuration } from './format-duration'

/** Reads what people type: 1:02:03, 2:05, 125 or 12.5. Nothing if it is no time. */
export function readTime(text: string): number | undefined {
  const [, hours, minutes, rest] =
    /^(?:(?:(\d{1,3}):)?(\d{1,3}):)?(\d{1,6}(?:[.,]\d{1,3})?)$/.exec(text.trim()) ?? []
  if (rest === undefined) return undefined
  const last = Number(rest.replace(',', '.'))
  if (minutes !== undefined && last >= 60) return undefined
  if (hours !== undefined && Number(minutes) >= 60) return undefined
  return Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + last
}

/** The same the other way round. Parts of a second are shown only where there are some. */
export function timeText(time: number): string {
  const thousandths = Math.round(time * 1000)
  const rest = thousandths % 1000
  const whole = formatDuration((thousandths - rest) / 1000)
  return rest === 0 ? whole : `${whole}.${String(rest).padStart(3, '0').replace(/0+$/, '')}`
}
