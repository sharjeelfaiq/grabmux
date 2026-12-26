import { useHistoryStore } from '@shared/ui/history-store'
import { useWatchStore } from '@shared/ui/watch-store'
import type { VideoPlayer } from 'expo-video'
import { useEffect } from 'react'
import { DeviceEventEmitter } from 'react-native'

/** How far an arrow to the side goes, in seconds. */
const STEP = 5
/** What Android says when a key goes down. */
const KEY_DOWN = 0

/** The keys of a keyboard, and the buttons on headphones that Android gives to the app in front. */
export function useWatchKeys(player: VideoPlayer | null): void {
  useEffect(() => {
    const press = ({
      eventType,
      eventKeyAction,
    }: {
      eventType: string
      eventKeyAction: number
    }) => {
      const { at, show, change, isPaused, areOptionsOpen } = useWatchStore.getState()
      const isElsewhere = areOptionsOpen || useHistoryStore.getState().deleting !== null
      if (eventKeyAction !== KEY_DOWN || isElsewhere) return
      const run: Partial<Record<string, () => void>> = {
        up: () => show(at - 1),
        previous: () => show(at - 1),
        down: () => show(at + 1),
        next: () => show(at + 1),
        left: () => player?.seekBy(-STEP),
        right: () => player?.seekBy(STEP),
        play: () => change({ isPaused: false }),
        pause: () => change({ isPaused: true }),
        playPause: () => change({ isPaused: !isPaused }),
      }
      run[eventType]?.()
    }
    const keys = DeviceEventEmitter.addListener('onHWKeyEvent', press)
    return () => keys.remove()
  }, [player])
}
