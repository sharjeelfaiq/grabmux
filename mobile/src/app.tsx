import { useAppStore, type Page } from '@shared/ui/app-store'
import { pageAbove } from '@shared/ui/menu'
import { offerCopiedLink } from '@shared/ui/copied-link'
import { useAppUpdateStore } from '@shared/ui/app-update-store'
import { useDownloadStore } from '@shared/ui/download-store'
import { useOutageStore } from '@shared/ui/outage-store'
import { useQueueStore } from '@shared/ui/queue-store'
import { useUnfinishedStore } from '@shared/ui/unfinished-store'
import { StatusBar } from 'expo-status-bar'
import { setBackgroundColorAsync } from 'expo-system-ui'
import { useEffect, type ComponentType } from 'react'
import { AppState, BackHandler, useColorScheme, useWindowDimensions, View } from 'react-native'
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import engine from '../modules/grabmux-engine'
import { Brand, PageMenu, RunningNow } from './components/menu'
import { UndoBar } from './components/undo-bar'
import { AboutPage } from './pages/about-page'
import { DownloadPage } from './pages/download-page'
import { HistoryPage } from './pages/history-page'
import { QueuePage } from './pages/queue-page'
import { SettingsPage } from './pages/settings-page'
import { SitesPage } from './pages/sites-page'
import { TextPage } from './pages/text-page'
import { showText, useTextStore } from './store/text-store'
import { useColours } from './ui/colours'

const PAGES: Record<Page, ComponentType> = {
  download: DownloadPage,
  queue: QueuePage,
  history: HistoryPage,
  settings: SettingsPage,
  sites: SitesPage,
  about: AboutPage,
}
/** From here on there is room for the menu beside the page. */
const WIDE = 720

export function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Frame />
    </SafeAreaProvider>
  )
}

/** Goes one step back inside the app. False when there is no such step. */
function goBack(): boolean {
  if (useTextStore.getState().shown) {
    showText(null)
    return true
  }
  const { page, openPage } = useAppStore.getState()
  if (page === 'download') return false
  openPage(pageAbove(page) ?? 'download')
  return true
}

function useConnections(): void {
  const loadSettings = useAppStore((state) => state.loadSettings)
  const openPage = useAppStore((state) => state.openPage)
  useEffect(() => {
    void loadSettings()
    // The folder may have been moved or restored while another app was in front.
    const change = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadSettings()
    })
    return () => change.remove()
  }, [loadSettings])

  useEffect(() => void useQueueStore.getState().load(), [])
  useEffect(() => void useUnfinishedStore.getState().load(), [])

  // The user tapped a notification.
  useEffect(
    () =>
      grabmux.onOpenPage((page) => {
        showText(null)
        if (page === 'download') useDownloadStore.getState().showDownload()
        // The progress of a queued download is on the page Queue.
        const isQueued =
          useQueueStore.getState().queue?.isRunning &&
          useDownloadStore.getState().download.status !== 'running'
        openPage(isQueued ? 'queue' : page)
      }),
    [openPage],
  )

  // Another app asked for a video, before or after this page was there.
  useEffect(() => {
    const showLink = async () => {
      const link = await grabmux.takeLink()
      if (!link) return
      showText(null)
      useDownloadStore.getState().showLink(link)
      openPage('download')
    }
    const showCopied = async () => {
      if (await offerCopiedLink()) showText(null)
    }
    // A video that another app sends comes before one that was only copied.
    void showLink().then(showCopied)
    const waiting = grabmux.onLinkWaiting(() => void showLink())
    // Only now does Android let Grabmux see what was copied, a moment after 'active'.
    const front = AppState.addEventListener('focus', () => void showCopied())
    return () => {
      waiting()
      front.remove()
    }
  }, [openPage])

  // A failed check is only mentioned in Settings.
  useEffect(() => void useAppUpdateStore.getState().check(), [])
  useEffect(() => void useOutageStore.getState().load(), [])

  useEffect(() => {
    // A function of its own each time. When Android makes the screen again, for example for larger
    // letters, the old one goes last and would otherwise take the same handler away.
    const back = BackHandler.addEventListener('hardwareBackPress', () => goBack())
    return () => back.remove()
  }, [])
}

function Frame() {
  useConnections()
  const colours = useColours()
  const insets = useSafeAreaInsets()
  const isWide = useWindowDimensions().width >= WIDE
  const page = useAppStore((state) => state.page)
  const shown = useTextStore((state) => state.shown)
  const isDark = useColorScheme() === 'dark'
  useEffect(() => {
    void setBackgroundColorAsync(colours.background)
    void engine.setButtonsForDark(isDark)
  }, [colours.background, isDark])
  const CurrentPage = PAGES[page]
  const content = shown ? <TextPage shown={shown} /> : <CurrentPage />

  return (
    <View
      style={{
        flex: 1,
        flexDirection: isWide ? 'row' : 'column',
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
        backgroundColor: colours.sidebar,
      }}
    >
      <StatusBar style="auto" />
      {isWide ? (
        <View style={{ width: 200, paddingBottom: insets.bottom + 12 }}>
          <Brand />
          <PageMenu isWide />
          <View style={{ flex: 1 }} />
          <RunningNow />
        </View>
      ) : (
        <Brand />
      )}
      <View
        style={{
          flex: 1,
          backgroundColor: colours.background,
          paddingBottom: isWide ? insets.bottom : 0,
        }}
      >
        {content}
        <UndoBar />
      </View>
      {!isWide && (
        <View
          style={{
            paddingBottom: insets.bottom,
            borderTopWidth: 1,
            borderTopColor: colours.border,
          }}
        >
          <RunningNow />
          <PageMenu isWide={false} />
        </View>
      )}
    </View>
  )
}
