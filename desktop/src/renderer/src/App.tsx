import { useEffect, useState } from 'react'
import { CollectionPanel } from '@/components/collections'
import { KeptPanel } from '@/components/kept-panel'
import { BackupDialog } from '@/components/settings/backup'
import { PresetPanel } from '@/components/settings/preset-settings'
import { ChangePanel } from '@/components/change-panel'
import { ListenLine, ListenPanel } from '@/components/listening'
import { DropFile } from '@/components/drop-file'
import { openList } from '@/components/other-lists'
import { SendPanel } from '@/components/send-panel'
import { TopBar } from '@/components/top-bar'
import { UndoBar } from '@/components/undo-bar'
import { VideoPanel } from '@/components/video-panel'
import { SavedText } from '@/components/video-text'
import { AboutPage } from '@/pages/about-page'
import { HomePage } from '@/pages/home-page'
import { SettingsPage } from '@/pages/settings-page'
import { SitesPage } from '@/pages/sites-page'
import { WatchPage } from '@/pages/watch-page'
import { tellBySound } from '@/lib/play-sound'
import { createSoundOutput } from '@/lib/sound-output'
import { useAppStore } from '@shared/ui/app/app-store'
import { offerCopiedLink } from '@shared/ui/sites/copied-link'
import { onStarted, partWithNews } from '@shared/ui/app/home'
import { plugSound } from '@shared/ui/listen/listen-store'
import { loadAtStart } from '@shared/ui/app/load-at-start'
import { useVideoStore } from '@shared/ui/video/video-store'
import { depthOf, wayFrom, type Way } from '@shared/ui/common/way'

export function App() {
  const page = useAppStore((state) => state.page)
  const loadSettings = useAppStore((state) => state.loadSettings)
  const openPart = useAppStore((state) => state.openPart)
  useEffect(() => {
    void loadSettings()
    // The folder may have been moved or restored while another app was in front.
    const reload = () => void loadSettings()
    // The question of the close button may have changed a setting before it hid the window.
    const reloadHidden = () => document.hidden && reload()
    window.addEventListener('focus', reload)
    document.addEventListener('visibilitychange', reloadHidden)
    return () => {
      window.removeEventListener('focus', reload)
      document.removeEventListener('visibilitychange', reloadHidden)
    }
  }, [loadSettings])

  useEffect(loadAtStart, [])
  useEffect(() => plugSound(createSoundOutput()), [])

  // The user clicked a notification.
  useEffect(() => grabmux.onOpenPage(() => openPart(partWithNews())), [openPart])
  useEffect(() => grabmux.onSound(tellBySound), [])
  // What the user starts is shown, wherever they are.
  useEffect(
    () =>
      onStarted((where) => {
        openPart('downloading')
        if (where === 'planned') openList('planned')
      }),
    [openPart],
  )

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
      <TopBar />
      {page === 'home' && <HomePage />}
      {page === 'watch' && <WatchPage />}
      {page === 'settings' && <SettingsPage />}
      {page === 'sites' && <SitesPage />}
      {page === 'about' && <AboutPage />}
      <UndoBar />
      <ListenLine />
      <DropFile />
      <VideoPanel />
      <ChangePanel />
      <KeptPanel />
      <SendPanel />
      <SavedText />
      <CollectionPanel />
      <ListenPanel />
      <PresetPanel />
      <BackupDialog />
    </div>
  )
}
