const twoDigits = (number: number) => `${number}`.padStart(2, '0')

/** Such as "2026-12-25 18.04", in the time of this phone. */
export function timeInName(at: number): string {
  const time = new Date(at)
  const day = [time.getFullYear(), time.getMonth() + 1, time.getDate()].map(twoDigits).join('-')
  return `${day} ${twoDigits(time.getHours())}.${twoDigits(time.getMinutes())}`
}
