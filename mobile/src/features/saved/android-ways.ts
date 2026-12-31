import { useHistoryStore } from '@shared/ui/saved/history-store'
import type { SendWay } from '@shared/ui/send/send-ways'
import { GOOGLE_DRIVE, share, toDrive, useHasDrive } from './share'

/** The ways to give files to somebody that only Android has. The page says what went wrong. */
export function useAndroidWays(files: readonly string[]): SendWay[] {
  const hasDrive = useHasDrive()
  if (files.length === 0) return []
  const hand = (to: typeof share) => () =>
    void to(...files).then((problem) => useHistoryStore.setState({ problem }))
  return [
    { name: 'Share', run: hand(share) },
    ...(hasDrive ? [{ name: GOOGLE_DRIVE, run: hand(toDrive) }] : []),
  ]
}
