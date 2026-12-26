import { pageAbove, useAppStore, type Page } from '@shared/ui/app-store'
import { offerCopiedLink } from '@shared/ui/copied-link'
import { useLinkFileStore } from '@shared/ui/link-file-store'
import { loadAtStart } from '@shared/ui/load-at-start'
import { useVideoStore } from '@shared/ui/video-store'
import { depthOf } from '@shared/ui/way'
import { StatusBar } from 'expo-status-bar'
import { setBackgroundColorAsync } from 'expo-system-ui'
import { useEffect, useState, type ComponentType } from 'react'
import {
  AppState,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  useColorScheme,
  View,
} from 'react-native'
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import engine from '../modules/grabmux-engine'
import { ChangePanel } from './components/change-panel'
import { KeptPanel } from './components/kept-panel'
import { BackupDialog } from './components/settings/backup'
import { PresetPanel } from './components/settings/preset-settings'
import { RunningNow } from './components/top-bar'
import { VideoPanel } from './components/video-panel'
import { AboutPage } from './pages/about-page'
import { HomePage } from './pages/home-page'
import { SettingsPage } from './pages/settings-page'
import { SitesPage } from './pages/sites-page'
import { StatusPage } from './pages/status-page'
import { TextPage } from './pages/text-page'
import { useStatusStore } from './store/status-store'
import { showText, useTextStore } from './store/text-store'
import { useColours } from './ui/colours'
import { watchMotion } from './ui/motion'
import { MovingPage, useWay, WayContext } from './ui/moving-page'

const PAGES: Record<Exclude<Page, 'home'> | 'status', ComponentType> = {
  status: StatusPage,
  settings: SettingsPage,
  sites: SitesPage,
  about: AboutPage,
}

/** A log or a licence can be opened from every page. */
const TEXT_DEPTH = 3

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
  const { isOpen, close } = useStatusStore.getState()
  if (isOpen) {
    close()
    return true
  }
  const { page, openPage } = useAppStore.getState()
  if (page === 'home') return false
  openPage(pageAbove(page))
  return true
}

/** Closes what is above the pages. */
function showHome(): void {
  showText(null)
  useStatusStore.getState().close()
}

function useConnections(): void {
  const loadSettings = useAppStore((state) => state.loadSettings)
  const openPage = useAppStore((state) => state.openPage)
  useEffect(() => {
    void loadSettings()
    void useStatusStore.getState().lookForApps()
    // The folder may have been moved or restored while another app was in front.
    const change = AppState.addEventListener('change', (state) => {
      if (state === 'active') void loadSettings()
    })
    return () => change.remove()
  }, [loadSettings])

  useEffect(loadAtStart, [])
  useEffect(watchMotion, [])

  // The user tapped a notification.
  useEffect(
    () =>
      grabmux.onOpenPage(() => {
        showHome()
        openPage('home')
      }),
    [openPage],
  )

  // Another app asked for a video, before or after this page was there.
  useEffect(() => {
    const showLink = async () => {
      const link = await grabmux.takeLink()
      if (!link) {
        // Or a text file with links.
        if (await useLinkFileStore.getState().take()) showHome()
        return
      }
      showHome()
      useVideoStore.getState().changeLink(link, true)
    }
    const showCopied = async () => {
      if (await offerCopiedLink()) showHome()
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
  }, [])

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
  const isTyping = useIsTyping()
  const page = useAppStore((state) => state.page)
  const shown = useTextStore((state) => state.shown)
  const isStatus = useStatusStore((state) => state.isOpen)
  const isDark = useColorScheme() === 'dark'
  useEffect(() => {
    void setBackgroundColorAsync(colours.background)
    void engine.setButtonsForDark(isDark)
  }, [colours.background, isDark])
  const name = isStatus ? 'status' : page
  const way = useWay(
    shown ? 'text' : name,
    shown ? TEXT_DEPTH : name === 'status' ? 1 : depthOf(name),
  )

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, backgroundColor: colours.background }}
    >
      <View
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          // The keyboard covers the buttons of Android.
          paddingBottom: isTyping ? 0 : insets.bottom,
        }}
      >
        <StatusBar style="auto" />
        <WayContext value={way}>
          {shown ? (
            <MovingPage key="text">
              <TextPage shown={shown} />
            </MovingPage>
          ) : name === 'home' ? (
            <HomePage />
          ) : (
            <OtherPage key={name} name={name} />
          )}
        </WayContext>
        {(page !== 'home' || isStatus) && <RunningNow />}
      </View>
      {/* A log or a licence that was opened from one of these is above it. */}
      {!shown && <VideoPanel />}
      {!shown && <ChangePanel />}
      {!shown && <KeptPanel />}
      {!shown && <PresetPanel />}
      {!shown && <BackupDialog />}
    </KeyboardAvoidingView>
  )
}

function OtherPage({ name }: { name: keyof typeof PAGES }) {
  const Page = PAGES[name]
  return (
    <MovingPage>
      <Page />
    </MovingPage>
  )
}

function useIsTyping(): boolean {
  const [isTyping, setIsTyping] = useState(false)
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setIsTyping(true))
    const hidden = Keyboard.addListener('keyboardDidHide', () => setIsTyping(false))
    return () => {
      shown.remove()
      hidden.remove()
    }
  }, [])
  return isTyping
}
