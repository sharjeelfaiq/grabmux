import { useAppUpdateStore } from './app-update-store'
import { useKeptStore } from './kept-store'
import { useOutageStore } from './outage-store'
import { useQueueStore } from './queue-store'
import { useUnfinishedStore } from './unfinished-store'

/** Asks for what both apps show without a press. The page says itself when something fails. */
export function loadAtStart(): void {
  void useQueueStore.getState().load()
  void useUnfinishedStore.getState().load()
  void useKeptStore.getState().load()
  void useOutageStore.getState().load()
  // A failed check is only mentioned in Settings.
  void useAppUpdateStore.getState().check()
}
