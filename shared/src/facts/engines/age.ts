// Without zod, because the script that asks whether the website needs a build cannot load it from here.

export const OLD_AFTER_DAYS = 60

/** Whether a test of this day says little about today. */
export const isOldResult = (day: string, now: Date): boolean =>
  now.getTime() - Date.parse(day) >= (OLD_AFTER_DAYS + 1) * 86_400_000
