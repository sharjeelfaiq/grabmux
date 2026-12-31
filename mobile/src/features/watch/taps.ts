import {
  addFavourite,
  favouriteEntry,
  turnFavourite,
  useIsFavourite,
} from '@shared/ui/saved/favourites'
import { useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import { useEffect, useRef, useState } from 'react'
import type { AccessibilityActionEvent, GestureResponderEvent } from 'react-native'
import engine from '../../../modules/grabmux-engine'
import { bringBack, isWhereTheyWere } from './leaving'
import { savedItemOf, useSavedItem } from './status-save'

/** So long a tap waits for a second one, in milliseconds. */
const WAIT_MS = 250

/** Where the finger was. A further heart in the same place is a new one. */
export interface Marked {
  x: number
  y: number
  count: number
}

/** A tap pauses and plays, or brings back the buttons that were there. Two of them mark a favourite, wherever they are. */
export function useTaps(one: Shown, isShown: boolean) {
  const [marked, setMarked] = useState<Marked | null>(null)
  /** While it runs, a further tap belongs to the one before. */
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const rest = () => {
    clearTimeout(timer.current)
    timer.current = undefined
  }
  // Another video has come, and what was meant for this one is over.
  useEffect(() => rest, [isShown])

  const wait = (run?: () => void) => {
    rest()
    timer.current = setTimeout(() => {
      timer.current = undefined
      run?.()
    }, WAIT_MS)
  }
  const tap = ({ nativeEvent: { locationX: x, locationY: y } }: GestureResponderEvent) => {
    const id = savedItemOf(one)?.id
    // What a screen reader or a keyboard presses has no place, and a status has to be saved before it can be marked.
    if (x === undefined || id === undefined) return turn(one, x, y)
    if (timer.current === undefined) return wait(() => turn(one, x, y))
    // A third tap belongs to it too, and does not pause.
    wait()
    engine.feel('pass')
    setMarked((before) => ({ x, y, count: (before?.count ?? 0) + 1 }))
    void addFavourite(id, tell)
  }
  return { tap, rest, marked }
}

const tell = (note: string) => useWatchStore.getState().change({ note })

function turn({ kind }: Shown, x: number, y: number): void {
  // A photo has nothing to pause, and its buttons never leave.
  if (kind === 'photo') return
  if (isWhereTheyWere(x, y)) return bringBack()
  const { isPaused, change } = useWatchStore.getState()
  change({ isPaused: !isPaused })
}

/** Marks what is watched, or takes the mark back. Null for a status that is not saved. */
export function useFavouriteEntry(one: Shown) {
  const id = useSavedItem(one)?.id
  const isFavourite = useIsFavourite(id)
  if (id === undefined) return null
  return { name: favouriteEntry(isFavourite), turn: () => void turnFavourite(id, tell) }
}

/** A screen reader keeps two taps for itself, so it offers the same by its name. */
export function useFavouriteAction(one: Shown) {
  const entry = useFavouriteEntry(one)
  return (
    entry && {
      accessibilityActions: [{ name: 'favourite', label: entry.name }],
      onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) =>
        nativeEvent.actionName === 'favourite' && entry.turn(),
    }
  )
}
