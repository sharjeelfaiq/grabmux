import { useEffect, useState } from 'react'
import { KeptPanel } from '@/components/kept-panel'
import { BackupDialog } from '@/components/settings/backup'
import { PresetPanel } from '@/components/settings/preset-settings'
import { ChangePanel } from '@/components/change-panel'
import { DropFile } from '@/components/drop-file'
import { TopBar } from '@/components/top-bar'
import { UndoBar } from '@/components/undo-bar'
import { VideoPanel } from '@/components/video-panel'
import { AboutPage } from '@/pages/about-page'
import { HomePage } from '@/pages/home-page'
import { SettingsPage } from '@/pages/settings-page'
import { SitesPage } from '@/pages/sites-page'
import { useAppStore } from '@shared/ui/app-store'
import { offerCopiedLink } from '@shared/ui/copied-link'
import { loadAtStart } from '@shared/ui/load-at-start'
import { useVideoStore } from '@shared/ui/video-store'
import { depthOf, wayFrom, type Way } from '@shared/ui/way'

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

  useEffect(loadAtStart, [])

  // The user clicked a notification.
  useEffect(() => grabmux.onOpenPage(() => openPage('home')), [openPage])

  // Another program asked for a video, before or after this page was loaded.
  useEffect(() => {
    const showLink = async () => {
      const link = await grabmux.takeLink()
      if (link) useVideoStore.getState().changeLink(link, true)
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
  }, [])

  const [last, setLast] = useState(page)
  const [way, setWay] = useState<Way>()
  if (page !== last) {
    setLast(page)
    setWay(wayFrom(depthOf(last), depthOf(page)))
  }

  return (
    <div
      className="flex h-full flex-col overflow-x-clip"
      data-way={way}
      // Only a change of the page moves it, and not what is drawn anew on it later.
      onAnimationEnd={({ animationName }) => animationName === 'steps' && setWay(undefined)}
    >
      {/* The title bar. Windows draws its three buttons on the right end. */}
      <div className="h-8 shrink-0 [app-region:drag]" />
      {page === 'home' ? (
        <HomePage />
      ) : (
        <>
          <TopBar />
          {page === 'settings' && <SettingsPage />}
          {page === 'sites' && <SitesPage />}
          {page === 'about' && <AboutPage />}
        </>
      )}
      <UndoBar />
      <DropFile />
      <VideoPanel />
      <ChangePanel />
      <KeptPanel />
      <PresetPanel />
      <BackupDialog />
    </div>
  )
}
