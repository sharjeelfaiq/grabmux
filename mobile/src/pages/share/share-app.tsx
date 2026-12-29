import { targetIn } from '@shared/facts/send/send-address'
import { useAppStore } from '@shared/ui/app/app-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useEffect, useState } from 'react'
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context'
import engine from '../../../modules/grabmux-engine'
import { linkIn } from '../../backend/opened-link'
import { TIMES, watchMotion } from '../../ui/motion'
import { SharePanel } from './share-panel'
import { beginShare, useIsShared } from './share-store'

watchMotion()

/** What Android opens above another app that shares something. It has the same downloads and settings as the whole app. */
export function ShareApp({ text }: { text: string }) {
  // Before that, the page would show what the app itself had read.
  const isRead = useIsShared()
  const [isClosing, setIsClosing] = useState(false)
  useEffect(() => {
    const link = linkIn(text)
    // The code of a PC is no video.
    if (link && targetIn(link)) return void engine.openFromShare(text)
    void useAppStore.getState().loadSettings()
    void useQueueStore.getState().load()
    void useHistoryStore.getState().load()
    const end = beginShare(link)
    void engine.shareShown()
    return end
  }, [text])
  const close = () => {
    setIsClosing(true)
    // Android fades it out before the other app gets the fingers again.
    setTimeout(() => void engine.closeShare(), TIMES.short)
  }
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {isRead && !isClosing && <SharePanel onClose={close} />}
    </SafeAreaProvider>
  )
}
