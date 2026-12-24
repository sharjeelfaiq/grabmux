import { MainButton } from '@/components/parts'
import { android } from '@/lib/site'

/** Leads to the page that offers the files and says what to expect. */
export function DownloadButtons() {
  if (!android) return <MainButton href="/download">Download for Windows 11</MainButton>
  return (
    <div className="flex flex-wrap gap-3">
      <MainButton href="/download" system="Windows">
        Download for Windows 11
      </MainButton>
      <MainButton href="/download#android" system="Android">
        Download for Android
      </MainButton>
    </div>
  )
}
