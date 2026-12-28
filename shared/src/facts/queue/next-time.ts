/** When it is this time next, on the clock of the device. Null if this is no time. */
export function nextTime(time: string, after: number): number | null {
  const [, hours, minutes] = /^(\d\d):(\d\d)$/.exec(time) ?? []
  if (Number(hours ?? 24) > 23 || Number(minutes) > 59) return null
  const date = new Date(after)
  date.setHours(Number(hours), Number(minutes), 0, 0)
  if (date.getTime() <= after) date.setDate(date.getDate() + 1)
  return date.getTime()
}
