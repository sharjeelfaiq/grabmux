import { isPlaceDue, keepPlace, placeOf } from '@shared/ui/saved/place-store'
import type { Watched } from './watch-store'

/** So near to where it has to go, the player is there. */
const NEAR_SECONDS = 5
/** So often the player may tell another place first. */
const MOST_WAITS = 12
/** So long the page says from where it went on. */
const SAY_SECONDS = 15

/** Where the player has to go. A new one each time, also to the same place. */
export type Aim = { seconds: number } | null

/** A long video goes on where the user stopped it, and any other begins at its beginning. */
export function goOn(one: Watched | null): { goTo: Aim; from: number | null } {
  const place = one?.kind === 'video' ? placeOf(one.item) : null
  const from = place && place.index === one!.index ? place.seconds : null
  return { goTo: from === null ? null : { seconds: from }, from }
}

export const isSaidLongEnough = (from: number | null, seconds: number): boolean =>
  from !== null && Math.abs(seconds - from) > SAY_SECONDS

let here: { one: Watched; seconds: number; all: number } | null = null
let waits = 0

/** Writes down where the one that plays is, as soon as the player has said so. */
export function keepHere(): void {
  if (here) keepPlace(here.one, here.seconds, here.all)
}

export function leave(): void {
  keepHere()
  here = null
  waits = 0
}

/** Hears from the player where it is. False while it is still on its way to the wanted place. */
export function hearPlayer(one: Watched, seconds: number, all: number, goTo: Aim): boolean {
  // A player begins at zero, and goes to the wanted place a moment later.
  const isThere = !goTo || Math.abs(seconds - goTo.seconds) < NEAR_SECONDS
  if (here?.one.key !== one.key && !isThere && waits++ < MOST_WAITS) return false
  here = { one, seconds, all }
  if (isPlaceDue(one, seconds)) keepHere()
  return true
}
