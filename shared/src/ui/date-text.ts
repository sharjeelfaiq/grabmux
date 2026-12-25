import type { HistoryList } from '@shared/api'

export const timeText = (time: number): string =>
  new Date(time).toLocaleTimeString([], { timeStyle: 'short' })

/** Today, Yesterday or the date. */
export function dayText(time: number, now = new Date()): string {
  const day = new Date(time).toDateString()
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (day === now.toDateString()) return 'Today'
  if (day === yesterday.toDateString()) return 'Yesterday'
  return new Date(time).toLocaleDateString([], { dateStyle: 'medium' })
}

export const dateText = (time: number): string => `${dayText(time)}, ${timeText(time)}`

/** For the middle of a sentence. */
export const dateInSentence = (time: number): string =>
  dateText(time).replace(/^(Today|Yesterday)/, (word) => word.toLowerCase())

/** The list has the newest first, so each day is one piece of it. */
export function byDay(items: HistoryList): { day: string; items: HistoryList }[] {
  const days: { day: string; items: HistoryList }[] = []
  for (const item of items) {
    const day = dayText(item.finishedAt)
    const last = days.at(-1)
    if (last?.day === day) last.items.push(item)
    else days.push({ day, items: [item] })
  }
  return days
}
