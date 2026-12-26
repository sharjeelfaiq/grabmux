import { targetIn } from '@shared/send-address'
import { useAppStore, type HomePart } from '@shared/ui/app-store'
import { offerCopiedLink } from '@shared/ui/copied-link'
import { onStarted, partWithNews } from '@shared/ui/home'
import { useLinkFileStore } from '@shared/ui/link-file-store'
import { plugSound } from '@shared/ui/listen-store'
import { loadAtStart } from '@shared/ui/load-at-start'
import { useSendStore } from '@shared/ui/send-store'
import { useVideoStore } from '@shared/ui/video-store'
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
import { BottomBar } from './components/bottom-bar'
import { ChangePanel } from './components/change-panel'
import { CollectionPanel } from './components/collections'
import { KeptPanel } from './components/kept-panel'
import { ListenLine, ListenPanel } from './components/listening'
import { BackupDialog } from './components/settings/backup'
import { PresetPanel } from './components/settings/preset-settings'
import { RunningNow } from './components/top-bar'
import { SendPanel } from './components/send-panel'
import { VideoPanel } from './components/video-panel'
import { SavedText } from './components/video-text'
import { AboutPage } from './pages/about-page'
import { ListsPage, PlannedPage, UnfinishedPage } from './pages/extra-pages'
import { HomePage } from './pages/home-page'
import { SearchPage } from './pages/search-page'
import { SettingsPage } from './pages/settings-page'
import { SitesPage } from './pages/sites-page'
import { StatusPage } from './pages/status-page'
import { TextPage } from './pages/text-page'
import { WatchPage } from './pages/watch-page'
import {
  depthOfPlace,
  goBack,
  isInBar,
  openExtra,
  showHome,
  showPart,
  usePlace,
  type Place,
} from './store/place-store'
import { tellBySound } from './store/play-sound'
import { followPlayer, soundOutput } from './store/sound-output'
import { useStatusStore } from './store/status-store'
import { useTextStore } from './store/text-store'
import { useColours } from './ui/colours'
import { watchMotion } from './ui/motion'
import { MovingPage, useWay, WayContext } from './ui/moving-page'

const PAGES: Record<Exclude<Place, HomePart>, ComponentType> = {
  statuses: StatusPage,
  search: SearchPage,
  planned: PlannedPage,
  unfinished: UnfinishedPage,
  lists: ListsPage,
  settings: SettingsPage,
  sites: SitesPage,
  about: AboutPage,
  watch: WatchPage,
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

function useConnections(): void {
  const loadSettings = useAppStore((state) => state.loadSettings)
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
  useEffect(() => {
    plugSound(soundOutput)
    return followPlayer()
  }, [])

  useEffect(() => grabmux.onSound(tellBySound), [])
  // The user tapped a notification.
  useEffect(() => grabmux.onOpenPage(() => showPart(partWithNews())), [])
  useEffect(
    () =>
      onStarted((where) => {
        showPart('downloading')
        if (where === 'planned') openExtra('planned')
      }),
    [],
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
      if (targetIn(link)) return void useSendStore.getState().start(link)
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
  const place = usePlace()
  const shown = useTextStore((state) => state.shown)
  // A video fills the whole screen, on black.
  const isWatching = place === 'watch' && !shown
  const isDark = useColorScheme() === 'dark' || isWatching
  useEffect(() => {
    void setBackgroundColorAsync(colours.background)
    void engine.setButtonsForDark(isDark)
  }, [colours.background, isDark])
  const hasBar = !shown && isInBar(place)
  const way = useWay(shown ? 'text' : place, shown ? TEXT_DEPTH : depthOfPlace(place))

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
          ...(isWatching && { paddingTop: 0, paddingLeft: 0, paddingRight: 0, paddingBottom: 0 }),
        }}
      >
        <StatusBar style={isWatching ? 'light' : 'auto'} />
        {/* The bar has its place in here, so it stays above the buttons of Android. */}
        <View style={{ flex: 1 }}>
          <WayContext value={way}>
            {shown ? (
              <MovingPage key="text">
                <TextPage shown={shown} />
              </MovingPage>
            ) : place === 'saved' || place === 'downloading' ? (
              <HomePage key={place} part={place} />
            ) : (
              <OtherPage key={place} place={place} />
            )}
          </WayContext>
          {hasBar ? (
            <BottomBar place={place} />
          ) : (
            place !== 'search' &&
            !isWatching && (
              <>
                <RunningNow />
                <ListenLine />
              </>
            )
          )}
        </View>
      </View>
      {/* A log or a licence that was opened from one of these is above it. */}
      {!shown && <VideoPanel />}
      {!shown && <ChangePanel />}
      {!shown && <KeptPanel />}
      {!shown && <SendPanel />}
      {!shown && <SavedText />}
      {!shown && <CollectionPanel />}
      {!shown && <ListenPanel />}
      {!shown && <PresetPanel />}
      {!shown && <BackupDialog />}
    </KeyboardAvoidingView>
  )
}

function OtherPage({ place }: { place: keyof typeof PAGES }) {
  const Page = PAGES[place]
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
