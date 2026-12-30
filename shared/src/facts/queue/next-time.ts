const MINUTE_MS = 60_000
/** In minutes. */
const DAY = 24 * 60

/** When it is this time next, on the clock of the device. Null if this is no time. */
export function nextTime(time: string, after: number): number | null {
  const [, hours, minutes] = /^(\d\d):(\d\d)$/.exec(time) ?? []
  if (Number(hours ?? 24) > 23 || Number(minutes) > 59) return null
  const now = new Date(after)
  const inMinutes = (date: Date) => date.getHours() * 60 + date.getMinutes()
  const wanted = Number(hours) * 60 + Number(minutes)
  // Counted from now, because one hour comes twice on the day on which summer time ends.
  const ahead = (wanted - inMinutes(now) + DAY) % DAY
  const soon = new Date(Math.floor(after / MINUTE_MS + ahead) * MINUTE_MS)
  if (ahead > 0 && inMinutes(soon) === wanted) return soon.getTime()
  // The clock is changed in between, or shows this time already.
  const on = (day: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, 0, wanted).getTime()
  return on(0) > after ? on(0) : on(1)
}
