import type { DragEvent } from 'react'
import { savedAmong, useChoiceStore } from '@shared/ui/saved/choice-store'
import { useHistoryStore, type SavedFile } from '@shared/ui/saved/history-store'

let isOwn = false
/** The file comes from Grabmux itself, so the window does not offer to read it as a list of links. */
export const isOwnDrag = () => isOwn

/**
 * Drags a saved file into another program. Windows does the rest as soon as it knows the file. One of several
 * chosen videos takes all their files along.
 */
export async function dragOut(event: DragEvent, item: SavedFile, index?: number): Promise<void> {
  event.preventDefault()
  isOwn = true
  const { open, openSeveral } = useHistoryStore.getState()
  const { chosen } = useChoiceStore.getState()
  if (index === undefined && 'id' in item && chosen.has(`saved-${item.id}`)) {
    await openSeveral(savedAmong(chosen), 'drag')
  } else await open(item, 'drag', index)
  // The page hears of the drop a moment after Windows has ended it.
  setTimeout(() => (isOwn = false), 500)
}
