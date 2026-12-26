import { MainButton } from '@/components/parts'
import { android } from '@/lib/site'

/** Leads to the page that offers the files and says what to expect. */
export function DownloadButtons({ isOnGrey }: { isOnGrey?: boolean }) {
  if (!android) return <MainButton href="/download">Download for Windows 11</MainButton>
  return (
    <div className="flex flex-wrap gap-3">
      <MainButton href="/download" system="Windows" isOnGrey={isOnGrey}>
        Download for Windows 11
      </MainButton>
      <MainButton href="/download#android" system="Android" isOnGrey={isOnGrey}>
        Download for Android
      </MainButton>
    </div>
  )
}
