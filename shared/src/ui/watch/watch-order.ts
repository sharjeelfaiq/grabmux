import { FUNCTIONS } from '@shared/facts/app/functions'

/** One name for it, whether the saved ones are watched or heard. */
export const SHUFFLE = FUNCTIONS.shuffle.name

export const AFTER = [
  { value: 'repeat', label: 'Repeat' },
  { value: 'next', label: 'Next video' },
  { value: 'shuffle', label: SHUFFLE },
  { value: 'stop', label: 'Stop' },
] as const
export type After = (typeof AFTER)[number]['value']

/** By chance, after what comes first. */
export function byChance<T>(list: readonly T[], isFirst: (one: T) => boolean): T[] {
  const rest = list.filter((one) => !isFirst(one))
  for (let i = rest.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1))
    ;[rest[i], rest[other]] = [rest[other]!, rest[i]!]
  }
  return [...list.filter(isFirst), ...rest]
}

/**
 * What follows what on the page Watch. With Shuffle, the one that is open comes first and each other one once.
 * The parts of a video that was split are one video, so they stay together and in their order.
 */
export function orderFor<T extends { kind: string }>(
  after: After,
  list: T[],
  now: T,
  videoOf: (one: T) => unknown,
): T[] {
  // A photo has no choice After the video, so among photos alone nobody could switch Shuffle off.
  if (after !== 'shuffle' || !list.some(({ kind }) => kind === 'video')) return list
  const videos = new Map<unknown, T[]>()
  for (const one of list) videos.set(videoOf(one), [...(videos.get(videoOf(one)) ?? []), one])
  return byChance([...videos.values()], (parts) => parts.includes(now)).flat()
}
