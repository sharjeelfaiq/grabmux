import { maxMbSchema } from '@shared/facts/video/quality'
import type { Choices } from './choices'

const USUAL = [16, 25, 50, 100]
export const OWN = 'own'
export const LIMIT_OPTIONS = [
  { value: '', label: 'Any size' },
  ...USUAL.map((mb) => ({ value: `${mb}`, label: `Up to ${mb} MB` })),
  { value: OWN, label: 'Another size' },
]
export const LIMIT_NOTE =
  'Grabmux takes the best version that fits, and converts nothing for it. A video without one is saved in its smallest version. Some room is left, because programs count megabytes differently.'
export const LIMIT_PROBLEM = 'Write a whole number of megabytes, like 200.'

export type SizeLimitChoices = Pick<Choices, 'maxMb' | 'chooseMaxMb'>

/** Which of the options is chosen. */
export const limitValue = ({ maxMb }: SizeLimitChoices): string =>
  maxMb === null ? '' : USUAL.includes(maxMb) ? `${maxMb}` : OWN

/** Takes what the user typed. False if it is no size. */
export function typeLimit(text: string, { chooseMaxMb }: SizeLimitChoices): boolean {
  const { success, data } = maxMbSchema.safeParse(Number(text.trim()))
  if (success) chooseMaxMb(data)
  return success
}
