import { z } from 'zod'

const LOWEST = 0.1
const HIGHEST = 1000

/** In megabytes per second, counted like the sizes in the app. Null means as fast as possible. */
export const speedLimitSchema = z.number().min(LOWEST).max(HIGHEST).nullable()

/** Reads what the user types: "2", "0.5" or "0,5". Undefined if it is no speed. */
export function readSpeedLimit(text: string): number | null | undefined {
  const typed = text.trim().replace(',', '.')
  if (typed === '') return null
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(typed)) return undefined
  const { success, data } = speedLimitSchema.safeParse(Number(typed))
  return success ? data : undefined
}

export const speedText = (megabytes: number): string => `${megabytes} MB per second`
