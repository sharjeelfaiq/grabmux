import { useAppUpdateStore } from '@shared/ui/app/app-update-store'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { useOutageStore } from '@shared/ui/problems/outage-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useUnfinishedStore } from '@shared/ui/downloads/unfinished-store'

/** Asks for what both apps show without a press. The page says itself when something fails. */
export function loadAtStart(): void {
  void useQueueStore.getState().load()
  void useUnfinishedStore.getState().load()
  void useKeptStore.getState().load()
  void useOutageStore.getState().load()
  void useGuideStore.getState().load()
  // A failed check is only mentioned in Settings.
  void useAppUpdateStore.getState().check()
}
