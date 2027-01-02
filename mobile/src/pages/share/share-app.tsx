import { targetIn } from '@shared/facts/send/send-address'
import { useAppStore } from '@shared/ui/app/app-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useEffect, useState } from 'react'
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context'
import engine from '../../../modules/grabmux-engine'
import { linkIn } from '../../backend/opened-link'
import { followUsage } from '../../features/usage/follow-usage'
import { TIMES, watchMotion } from '../../ui/motion'
import { SharePanel } from './share-panel'
import { beginShare, useIsShared } from './share-store'

watchMotion()

/** What Android opens above another app that shares something. It has the same downloads and settings as the whole app. */
export function ShareApp({ text, order }: { text: string; order: number }) {
  // Before that, the page would show what the app itself had read.
  const isRead = useIsShared()
  const [isReady, setIsReady] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  useEffect(followUsage, [])
  useEffect(() => {
    const link = linkIn(text)
    // The code of a PC is no video.
    if (link && targetIn(link)) return void engine.openFromShare(text)
    void useAppStore.getState().loadSettings()
    void useQueueStore.getState().load()
    void useHistoryStore.getState().load()
    let end: (() => void) | undefined
    let isOver = false
    void engine.shareReady(order).then((isNewest) => {
      if (!isNewest || isOver) return
      end = beginShare(link)
      setIsReady(true)
      void engine.shareShown()
    })
    return () => {
      isOver = true
      end?.()
    }
  }, [text, order])
  const close = () => {
    setIsClosing(true)
    // Android fades it out before the other app gets the fingers again.
    setTimeout(() => void engine.closeShare(order), TIMES.short)
  }
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {isReady && isRead && !isClosing && <SharePanel onClose={close} />}
    </SafeAreaProvider>
  )
}
