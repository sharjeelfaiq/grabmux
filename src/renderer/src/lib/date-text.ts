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
