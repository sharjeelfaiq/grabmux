import { MainButton } from '@/components/parts'
import { android } from '@/lib/site'

/** Leads to the page that offers the files and says what to expect. */
export function DownloadButtons() {
  return (
    <div className="flex flex-wrap gap-3">
      <MainButton href="/download">Download for Windows 11</MainButton>
      {android && <MainButton href="/download#android">Download for Android</MainButton>}
    </div>
  )
}
