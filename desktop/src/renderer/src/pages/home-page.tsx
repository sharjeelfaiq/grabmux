import { useEffect, useRef, useSyncExternalStore } from 'react'
import { MAIN_SITES } from '@shared/sites'
import { AppUpdateNotice } from '@/components/app-update'
import { LastDownload } from '@/components/last-download'
import { LinkField } from '@/components/link-field'
import { KeptLists } from '@/components/kept-lists'
import { LargeLines, Logo } from '@/components/logo'
import { NextList, QueueNotices } from '@/components/next-list'
import { DownloadingNow } from '@/components/now'
import { OutageTop } from '@/components/outage'
import { PermissionNotice } from '@/components/permission-notice'
import { PlannedVideos } from '@/components/planned'
import { SaveFolderLine } from '@/components/save-folder'
import { Saved } from '@/components/saved'
import { SettingsButton, TopBar } from '@/components/top-bar'
import { Moving } from '@/components/ui/moving'
import { UnfinishedDownloads } from '@/components/unfinished-downloads'
import { useHistoryStore } from '@shared/ui/history-store'
import { onStarted, useHome } from '@shared/ui/home'
import { newsNow, onNews } from '@shared/ui/news'

/** What is being saved, what waits, and what was saved. */
export function HomePage() {
  const load = useHistoryStore((state) => state.load)
  const { isLoaded, isFirst } = useHome()
  // The page is drawn again when news come or go, so that what is below them can give way.
  useSyncExternalStore(onNews, newsNow)
  useEffect(() => {
    const reload = () => void load()
    reload()
    // Files may have been moved while another app was in front.
    window.addEventListener('focus', reload)
    return () => window.removeEventListener('focus', reload)
  }, [load])
  if (!isLoaded) return null
  return isFirst ? <FirstStart /> : <Library />
}

/** Nothing was saved yet, so there is only one thing to do. */
function FirstStart() {
  return (
    <Moving as="main" isClear className="relative flex min-h-0 flex-1 overflow-auto">
      <div className="z-10 my-auto w-full max-w-160 space-y-4 px-6 py-5 md:px-16">
        <Logo className="size-12" />
        <h1 className="max-w-[10ch] text-[34px] leading-[1.08] font-bold tracking-[-.02em] md:text-[52px]">
          Save a video to this PC
        </h1>
        <p className="max-w-[46ch] text-muted-foreground md:text-[17px]">
          Public videos from {MAIN_SITES}. You see what was found before anything is downloaded.
          Several links work too, one on each line. Or type words to search YouTube.
        </p>
        <LinkField />
        <SaveFolderLine />
        <Notices />
      </div>
      <LargeLines className="absolute top-0 right-[13%] hidden h-full w-[30%] lg:block" />
      <div className="absolute top-0 right-4 z-10 md:right-7">
        <SettingsButton />
      </div>
    </Moving>
  )
}

function Library() {
  const { queue, hasNow, hasNext } = useHome()
  const page = useRef<Moving>(null)
  useEffect(() => onStarted(() => page.current?.element.current?.scrollTo({ top: 0 })), [])
  return (
    <>
      <TopBar />
      <Moving
        as="main"
        ref={page}
        className="min-h-0 flex-1 space-y-8 overflow-auto px-4 pt-1 pb-7 md:px-7"
      >
        <h1 className="sr-only">Your videos</h1>
        <Notices />
        <LastDownload />
        {queue && <QueueNotices queue={queue} />}
        {(hasNow || hasNext) && (
          <Moving
            as="div"
            order={`${hasNow} ${hasNext}`}
            className={
              hasNow && hasNext
                ? 'grid items-start gap-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'
                : 'max-w-180'
            }
          >
            <DownloadingNow />
            {queue && <NextList queue={queue} />}
          </Moving>
        )}
        <PlannedVideos />
        <UnfinishedDownloads />
        <KeptLists />
        <Saved />
      </Moving>
    </>
  )
}

/** News that has nothing to do with one video. */
const Notices = () => (
  <>
    <OutageTop />
    <AppUpdateNotice />
    <PermissionNotice />
  </>
)
