import { useEffect } from 'react'
import { PageMenu } from '@/components/page-menu'
import { AboutPage } from '@/pages/about-page'
import { DownloadPage } from '@/pages/download-page'
import { HistoryPage } from '@/pages/history-page'
import { QueuePage } from '@/pages/queue-page'
import { SettingsPage } from '@/pages/settings-page'
import { useAppStore } from '@/store/app-store'
import { useAppUpdateStore } from '@/store/app-update-store'
import { useQueueStore } from '@/store/queue-store'
import { useUnfinishedStore } from '@/store/unfinished-store'

const PAGES = {
  download: DownloadPage,
  queue: QueuePage,
  history: HistoryPage,
  settings: SettingsPage,
  about: AboutPage,
}

export function App() {
  const page = useAppStore((state) => state.page)
  const loadSettings = useAppStore((state) => state.loadSettings)
  useEffect(() => {
    void loadSettings()
    // The folder may have been moved or restored while another app was in front.
    const reload = () => void loadSettings()
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [loadSettings])

  useEffect(() => void useQueueStore.getState().load(), [])
  useEffect(() => void useUnfinishedStore.getState().load(), [])

  // A failed check is only mentioned in Settings.
  useEffect(() => void useAppUpdateStore.getState().check(), [])

  const CurrentPage = PAGES[page]
  return (
    <div className="flex h-full flex-col">
      <PageMenu />
      <CurrentPage />
    </div>
  )
}
