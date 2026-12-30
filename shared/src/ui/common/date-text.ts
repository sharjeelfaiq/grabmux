let hourCycle: 'h12' | 'h23' | null = null

/** For a device on which this is a setting of its own. Otherwise the language decides it. */
export const setClock = (has24Hours: boolean): void => void (hourCycle = has24Hours ? 'h23' : 'h12')

const timeText = (time: number): string =>
  new Date(time).toLocaleTimeString(
    [],
    hourCycle ? { hour: 'numeric', minute: '2-digit', hourCycle } : { timeStyle: 'short' },
  )

/** A time of the day like "02:30", as the clock of the device shows it. */
export function timeOfDayText(time: string): string {
  const [hour, minute] = time.split(':').map(Number)
  return timeText(new Date(2026, 0, 1, hour, minute).getTime())
}

/** Today, Yesterday or the date. */
export function dayText(time: number, now = new Date()): string {
  const day = new Date(time).toDateString()
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (day === now.toDateString()) return 'Today'
  if (day === yesterday.toDateString()) return 'Yesterday'
  return new Date(time).toLocaleDateString([], { dateStyle: 'medium' })
}

/** The same without this year, for a narrow place. */
export function shortDay(time: number, now = new Date()): string {
  const date = new Date(time)
  if (date.getFullYear() !== now.getFullYear() || /^[TY]/.test(dayText(time, now))) {
    return dayText(time, now)
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export const dateText = (time: number): string => `${dayText(time)}, ${timeText(time)}`

/** For the middle of a sentence. */
export const dateInSentence = (time: number): string =>
  dateText(time).replace(/^(Today|Yesterday)/, (word) => word.toLowerCase())

/** Like "today" or "on Dec 27, 2026". */
export const dayInSentence = (time: number): string => {
  const day = dayText(time)
  return /^[TY]\w+day$/.test(day) ? day.toLowerCase() : `on ${day}`
}

/** When something happens or has happened, for the end of a sentence. */
export function clockText(time: number, now = new Date()): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).toDateString()
  const day = new Date(time).toDateString() === tomorrow ? 'tomorrow' : dayText(time, now)
  const isNear = day === 'tomorrow' || day === 'Today' || day === 'Yesterday'
  return `${isNear ? day.toLowerCase() : `on ${day}`} at ${timeText(time)}`
}
