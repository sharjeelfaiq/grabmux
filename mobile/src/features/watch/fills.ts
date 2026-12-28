import { useWatchStore } from '@shared/ui/watch/watch-store'
import { create } from 'zustand'
import { fillsScreen, type Size } from './size'

/** The size of the video that is watched, for the buttons beside it. */
export const useShownSize = create<{ size: Size | null }>(() => ({ size: null }))

/** Whether the picture fills the screen. The app decides it, until the user does. */
export function useFills(video: Size | null, screen: Size): boolean {
  const wanted = useWatchStore((state) => state.fills)
  return wanted ?? (video !== null && fillsScreen(video, screen))
}
