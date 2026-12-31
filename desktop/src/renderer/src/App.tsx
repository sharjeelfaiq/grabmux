import { useEffect, useState } from 'react'
import { CollectionPanel } from '@/features/saved/collections'
import { Tips } from '@/ui/tips'
import { followRightClicks } from '@/ui/menus/right-click'
import { KeptPanel } from '@/features/lists/kept-panel'
import { BackupDialog } from '@/features/settings/backup'
import { RestoreDialog } from '@/features/settings/whole-backup'
import { PresetPanel } from '@/features/settings/preset-settings'
import { ChangePanel } from '@/features/queue/change-panel'
import { ListenLine, ListenPanel } from '@/features/listen/listening'
import { GrowingPicture } from '@/features/watch/growing-picture'
import { TravellingPicture } from '@/features/downloads/travelling-picture'
import { DropFile } from '@/features/sites/drop-file'
import { openList } from '@/features/lists/other-lists'
import { SendPanel } from '@/features/send/send-panel'
import { TopBar } from '@/pages/top-bar'
import { BottomLine } from '@/features/app/bottom-line'
import { ChoiceBar } from '@/features/saved/choosing'
import { useGoBack } from '@/features/app/go-back'
import { VideoPanel } from '@/pages/video-panel'
import { SavedText } from '@/features/text/video-text'
import { AboutPage } from '@/pages/about-page'
import { AppsPage } from '@/pages/apps-page'
import { FunctionsPage } from '@/pages/functions-page'
import { HomePage } from '@/pages/home-page'
import { SettingsPage } from '@/pages/settings-page'
import { SitesPage } from '@/pages/sites-page'
import { WatchPage } from '@/pages/watch-page'
import { tellBySound } from '@/features/listen/play-sound'
import { createSoundOutput } from '@/features/listen/sound-output'
import { depthOf, useAppStore } from '@shared/ui/app/app-store'
import { offerCopiedLink } from '@shared/ui/sites/copied-link'
import { onStarted, partWithNews } from '@shared/ui/home'
import { plugSound } from '@shared/ui/listen/listen-store'
import { followUndo } from '@shared/ui/follow-undo'
import { followUse } from '@shared/ui/follow-use'
import { loadAtStart } from '@shared/ui/load-at-start'
import { useVideoStore } from '@shared/ui/video/video-store'
import { wayFrom, type Way } from '@shared/ui/common/way'

export function App() {
  const page = useAppStore((state) => state.page)
  const part = useAppStore((state) => state.part)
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
  useEffect(followUse, [])
  useEffect(followUndo, [])
  useEffect(followRightClicks, [])
  useGoBack()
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
    // Into a video and out of it, only its picture moves.
    const isWatch = page === 'watch' || last === 'watch'
    setWay(isWatch ? undefined : wayFrom(depthOf(last), depthOf(page)))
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
      {page === 'functions' && <FunctionsPage />}
      {page === 'sites' && <SitesPage />}
      {page === 'apps' && <AppsPage />}
      {page === 'about' && <AboutPage />}
      <BottomLine />
      {page === 'home' && part === 'saved' && <ChoiceBar />}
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
      <RestoreDialog />
      <Tips />
      <GrowingPicture page={page} />
      <TravellingPicture />
    </div>
  )
}
