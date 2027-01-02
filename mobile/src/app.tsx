import { setClock } from '@shared/ui/common/date-text'
import { targetIn } from '@shared/facts/send/send-address'
import { useAppStore } from '@shared/ui/app/app-store'
import { offerCopiedLink } from '@shared/ui/sites/copied-link'
import { onStarted, partWithNews } from '@shared/ui/home'
import { useLinkFileStore } from '@shared/ui/saved/link-file-store'
import { plugSound } from '@shared/ui/listen/listen-store'
import { followUndo } from '@shared/ui/follow-undo'
import { followUse } from '@shared/ui/follow-use'
import { loadAtStart } from '@shared/ui/load-at-start'
import { useSendStore } from '@shared/ui/send/send-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { StatusBar } from 'expo-status-bar'
import { setBackgroundColorAsync } from 'expo-system-ui'
import { useEffect } from 'react'
import { AppState, BackHandler, KeyboardAvoidingView, useColorScheme, View } from 'react-native'
import {
  initialWindowMetrics,
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context'
import engine from '../modules/grabmux-engine'
import { ChangePanel } from './features/queue/change-panel'
import { CollectionPanel } from './features/saved/collections'
import { lookForDrive } from './features/saved/share'
import { KeptPanel } from './features/lists/kept-panel'
import { ListenPanel } from './features/listen/listening'
import { BackUpDialog } from './features/settings/back-up'
import { BackupDialog } from './features/settings/backup'
import { RestoreDialog } from './features/settings/whole-backup'
import { TravellingPicture } from './features/downloads/travelling-picture'
import { PresetPanel } from './features/settings/preset-settings'
import { SendPanel } from './features/send/send-panel'
import { endShare } from './pages/share/share-store'
import { VideoPanel } from './pages/video-panel'
import { SavedText } from './features/text/video-text'
import { BehindBar } from './pages/bar/bottom-bar'
import { usePageGround } from './pages/page-ground'
import { PageStack } from './pages/page-stack'
import { goBack, isInBar, openExtra, showHome, showPart, usePath } from './features/app/place-store'
import { tellBySound } from './features/listen/play-sound'
import { followPlayer, soundOutput } from './features/listen/sound-output'
import { BehindAndroid } from './features/app/title-ground'
import { followShortcuts } from './features/app/shortcuts'
import { useStatusStore } from './features/statuses/status-store'
import { useTextStore } from './features/app/text-store'
import { useIsTyping } from './ui/keyboard'
import { watchMotion } from './ui/motion'

export function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Frame />
    </SafeAreaProvider>
  )
}

/** The user can change it in Android at any time. */
const lookAtPhone = () => {
  setClock(engine.has24Hours())
  lookForDrive()
}
lookAtPhone()

function useConnections(): void {
  const loadSettings = useAppStore((state) => state.loadSettings)
  useEffect(() => {
    void loadSettings()
    void useStatusStore.getState().lookForApps()
    // The folder may have been moved or restored while another app was in front.
    const change = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      lookAtPhone()
      void loadSettings()
    })
    return () => change.remove()
  }, [loadSettings])

  useEffect(loadAtStart, [])
  useEffect(followUse, [])
  useEffect(followUndo, [])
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
        // The user is in another app, and the page here stays as it was.
        if (engine.isSharing()) return
        showPart('downloading')
        if (where === 'planned') openExtra('planned')
      }),
    [],
  )

  useEffect(followShortcuts, [])

  // Another app asked for a video, before or after this page was there.
  useEffect(() => {
    const showLink = async () => {
      const link = await grabmux.takeLink()
      if (!link) {
        // Or a text file with links.
        if (await useLinkFileStore.getState().take()) showHome()
        return
      }
      endShare()
      if (targetIn(link)) return void useSendStore.getState().start(link)
      showHome()
      useVideoStore.getState().changeLink(link, true)
    }
    const showCopied = async () => {
      // Then something above another app was touched, and not Grabmux.
      if (engine.isSharing()) return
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
  const insets = useSafeAreaInsets()
  const isTyping = useIsTyping()
  const path = usePath()
  const shown = useTextStore((state) => state.shown)
  const ground = usePageGround(shown ? 'text' : path.at(-1)!)
  // A video fills the whole screen, on black.
  const isWatching = path.includes('watch') && !shown
  const isDark = useColorScheme() === 'dark' || isWatching
  useEffect(() => {
    // It would colour the panel that is open above another app.
    if (engine.isSharing()) return
    void setBackgroundColorAsync(ground)
    void engine.setButtonsForDark(isDark)
  }, [ground, isDark])

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: ground }}>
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
        {isInBar(path.at(-1)!) && !shown && <BehindBar below={isTyping ? 0 : insets.bottom} />}
        <PageStack path={path} text={shown} />
        {!isWatching && <BehindAndroid {...insets} />}
      </View>
      <TravellingPicture />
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
      {!shown && <BackUpDialog />}
      {!shown && <RestoreDialog />}
    </KeyboardAvoidingView>
  )
}
