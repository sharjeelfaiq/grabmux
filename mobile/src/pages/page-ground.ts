import type { Place } from '../features/app/place-store'
import { useColours } from '../ui/colours'

/** The pages with groups of rows. They have the toned ground, up to the edges of the screen. */
const TONED: readonly string[] = [
  'settings',
  'functions',
  'sites',
  'apps',
  'about',
  'planned',
  'unfinished',
  'lists',
] satisfies Place[]
export const isToned = (page: string): boolean => TONED.includes(page)

export function usePageGround(page: string): string {
  const { background, ground } = useColours()
  return isToned(page) ? ground : background
}
