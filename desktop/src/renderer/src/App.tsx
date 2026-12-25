import { useEffect } from 'react'
import { Sidebar } from '@/components/sidebar'
import { UndoBar } from '@/components/undo-bar'
import { AboutPage } from '@/pages/about-page'
import { DownloadPage } from '@/pages/download-page'
import { HistoryPage } from '@/pages/history-page'
import { QueuePage } from '@/pages/queue-page'
import { SettingsPage } from '@/pages/settings-page'
import { SitesPage } from '@/pages/sites-page'
import { useAppStore } from '@shared/ui/app-store'
import { offerCopiedLink } from '@shared/ui/copied-link'
import { useAppUpdateStore } from '@shared/ui/app-update-store'
import { useDownloadStore } from '@shared/ui/download-store'
import { useOutageStore } from '@shared/ui/outage-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { useUnfinishedStore } from '@shared/ui/unfinished-store'

const PAGES = {
  download: DownloadPage,
  queue: QueuePage,
  history: HistoryPage,
  settings: SettingsPage,
  sites: SitesPage,
  about: AboutPage,
}

export function App() {
  const page = useAppStore((state) => state.page)
  const loadSettings = useAppStore((state) => state.loadSettings)
  const openPage = useAppStore((state) => state.openPage)
  useEffect(() => {
    void loadSettings()
    // The folder may have been moved or restored while another app was in front.
    const reload = () => void loadSettings()
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [loadSettings])

  useEffect(() => void useQueueStore.getState().load(), [])
  useEffect(() => void useUnfinishedStore.getState().load(), [])

  // The user clicked a notification.
  useEffect(
    () =>
      grabmux.onOpenPage((page) => {
        if (page === 'download') useDownloadStore.getState().showDownload()
        openPage(page)
      }),
    [openPage],
  )

  // Another program asked for a video, before or after this page was loaded.
  useEffect(() => {
    const showLink = async () => {
      const link = await grabmux.takeLink()
      if (!link) return
      useDownloadStore.getState().showLink(link)
      openPage('download')
    }
    const showCopied = () => void offerCopiedLink()
    // A video that another program sends comes before one that was only copied.
    void showLink().then(showCopied)
    const waiting = grabmux.onLinkWaiting(() => void showLink())
    window.addEventListener('focus', showCopied)
    return () => {
      waiting()
      window.removeEventListener('focus', showCopied)
    }
  }, [openPage])

  // A failed check is only mentioned in Settings.
  useEffect(() => void useAppUpdateStore.getState().check(), [])
  useEffect(() => void useOutageStore.getState().load(), [])

  const CurrentPage = PAGES[page]
  return (
    <div className="grid h-full grid-cols-[128px_minmax(0,1fr)] grid-rows-[32px_minmax(0,1fr)] md:grid-cols-[184px_minmax(0,1fr)]">
      {/* The title bar. Windows draws its three buttons on the right end. */}
      <div className="col-span-2 bg-sidebar [app-region:drag]" />
      <Sidebar />
      <div className="flex min-h-0 flex-col">
        <CurrentPage />
        <UndoBar />
      </div>
    </div>
  )
}
