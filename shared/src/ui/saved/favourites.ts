import { FAVOURITES } from '@shared/api'
import { put } from './collection-store'
import { useHistoryStore } from './history-store'
import type { SavedVideo } from './history-view'

/** The name of the button with the heart. */
export const FAVOURITE = 'Favourite'

const isMarked = (item: SavedVideo | undefined) =>
  item?.collections?.includes(FAVOURITES.id) === true

/** Marks a saved video, or takes the mark back. A problem is told where the user looks. */
export async function turnFavourite(id: number, tell: (problem: string) => void): Promise<void> {
  const item = useHistoryStore.getState().items?.find((one) => one.id === id)
  const problem = item && (await put([id], FAVOURITES.id, !isMarked(item)))
  if (problem) tell(problem)
}

/** Marks a saved video and never takes the mark back, so that nobody loses one with a tap too many. */
export async function addFavourite(id: number, tell: (problem: string) => void): Promise<void> {
  const item = useHistoryStore.getState().items?.find((one) => one.id === id)
  if (item && !isMarked(item)) await turnFavourite(id, tell)
}

/** Whether a saved video is one now, also if its page was opened before that. */
export const useIsFavourite = (id: number | undefined): boolean =>
  useHistoryStore(({ items }) => isMarked(items?.find((one) => one.id === id)))

/** The entry in the menu of a saved video. */
export const favouriteEntry = (isFavourite: boolean): string =>
  isFavourite ? 'Remove from favourites' : 'Add to favourites'
