import { MAIN_SITES } from '@shared/sites'
import { useAppStore } from '@shared/ui/app-store'
import { useHistoryStore } from '@shared/ui/history-store'
import { onStarted, useHome } from '@shared/ui/home'
import { useEffect, useRef, type ComponentRef } from 'react'
import { AppState, ScrollView, useWindowDimensions, View } from 'react-native'
import { AppUpdateNotice } from '../components/app-update'
import { KeptLists } from '../components/kept-lists'
import { LastDownload } from '../components/last-download'
import { LinkBar } from '../components/link-bar'
import { NextList, QueueNotices } from '../components/next-list'
import { DownloadingNow } from '../components/now'
import { OutageTop } from '../components/outage'
import { PermissionNotice } from '../components/permission-notice'
import { PlannedVideos } from '../components/planned'
import { SaveFolderLine } from '../components/save-folder'
import { Saved } from '../components/saved'
import { Brand, SettingsButton, StatusButton } from '../components/top-bar'
import { UndoBar } from '../components/undo-bar'
import { UnfinishedDownloads } from '../components/unfinished-downloads'
import { LargeLines } from '../ui/logo'
import { MovingPage } from '../ui/moving-page'
import { Heading, Text } from '../ui/text'
import { moveParts } from './moving-parts'

/** What is being saved, what waits, and what was saved. */
export function HomePage() {
  const load = useHistoryStore((state) => state.load)
  const { isLoaded, isFirst } = useHome()
  useEffect(moveParts, [])
  useEffect(() => {
    void load()
    // Files may have been moved while another app was in front.
    const change = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load()
    })
    return () => change.remove()
  }, [load])
  return (
    <>
      <MovingPage>{isLoaded && (isFirst ? <FirstStart /> : <Library />)}</MovingPage>
      <UndoBar />
      <LinkBar />
    </>
  )
}

/** Nothing was saved yet, so there is only one thing to do. */
function FirstStart() {
  const openPage = useAppStore((state) => state.openPage)
  const { height, width } = useWindowDimensions()
  const hasRoom = height > 560 && height > width
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center' }}
        keyboardShouldPersistTaps="handled"
      >
        {hasRoom && (
          <View
            style={{
              flex: 1,
              width: '100%',
              maxWidth: 600,
              minHeight: 170,
              overflow: 'hidden',
              left: 20,
            }}
          >
            <LargeLines width={Math.min(width, 640) * 0.64} />
          </View>
        )}
        <View style={{ width: '100%', maxWidth: 640, padding: 20, paddingTop: 18, gap: 12 }}>
          <Heading
            style={{ fontSize: 34, lineHeight: 38, letterSpacing: -0.5, maxWidth: 260 }}
            maxFontSizeMultiplier={1.5}
          >
            Save a video to this phone
          </Heading>
          <Text tone="muted">
            Public videos from {MAIN_SITES}. You see what was found before anything is downloaded.
            Several links work too, one on each line. Or type words to search YouTube.
          </Text>
          <SaveFolderLine />
          <Notices />
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', top: 6, right: 16, flexDirection: 'row', gap: 8 }}>
        <StatusButton />
        <SettingsButton open={() => openPage('settings')} />
      </View>
    </View>
  )
}

function Library() {
  const { queue } = useHome()
  const page = useRef<ComponentRef<typeof ScrollView>>(null)
  useEffect(() => onStarted(() => page.current?.scrollTo({ y: 0, animated: false })), [])
  return (
    <>
      <Brand />
      <ScrollView
        ref={page}
        contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 28, gap: 28 }}
        keyboardShouldPersistTaps="handled"
      >
        <Notices />
        <LastDownload />
        {queue && <QueueNotices queue={queue} />}
        <Narrow>
          <DownloadingNow />
          {queue && <NextList queue={queue} />}
          <PlannedVideos />
          <UnfinishedDownloads />
          <KeptLists />
        </Narrow>
        <Saved />
      </ScrollView>
    </>
  )
}

/** One column in a width that is easy to read, also on a tablet. */
const Narrow = ({ children }: { children: React.ReactNode }) => (
  <View style={{ width: '100%', maxWidth: 640, gap: 28 }}>{children}</View>
)

/** News that has nothing to do with one video. */
const Notices = () => (
  <>
    <OutageTop />
    <AppUpdateNotice />
    <PermissionNotice />
  </>
)
