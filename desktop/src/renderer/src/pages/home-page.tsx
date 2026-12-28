import { useEffect, useSyncExternalStore } from 'react'
import { MAIN_SITES } from '@shared/facts/sites/sites'
import { LinkField } from '@/features/sites/link-field'
import { LargeLines } from '@/features/app/logo'
import { Notices } from '@/features/app/notices'
import { SaveFolderLine } from '@/features/files/save-folder'
import { Moving } from '@/ui/moving'
import { DownloadingPage } from '@/pages/downloading-page'
import { SavedPage } from '@/pages/saved-page'
import { useAppStore } from '@shared/ui/app/app-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useHome } from '@shared/ui/home'
import { newsNow, onNews } from '@shared/ui/news'

/** What was saved, or what is being saved and waits. */
export function HomePage() {
  const load = useHistoryStore((state) => state.load)
  const part = useAppStore((state) => state.part)
  const { isLoaded, isFirst, queue } = useHome()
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
  if (isFirst) return <FirstStart />
  return part === 'saved' ? <SavedPage /> : <DownloadingPage queue={queue} />
}

/** Nothing was saved yet, so there is only one thing to do. */
function FirstStart() {
  return (
    <Moving as="main" isClear className="relative flex min-h-0 flex-1 overflow-auto">
      <div className="z-10 my-auto w-full max-w-160 space-y-4 px-6 pt-2 pb-16 md:px-16">
        <h1 className="max-w-[10ch] text-4xl leading-[1.08] font-bold tracking-[-.02em] md:text-5xl md:leading-[1.08]">
          Save a video to this PC
        </h1>
        <p className="max-w-[46ch] text-muted-foreground md:text-lg">
          Copy a link from {MAIN_SITES} and press Paste. Or type words to search YouTube.
        </p>
        <LinkField isLarge />
        <SaveFolderLine />
        <Notices />
      </div>
      <LargeLines className="absolute top-0 right-[13%] hidden h-full w-[30%] lg:block" />
    </Moving>
  )
}
