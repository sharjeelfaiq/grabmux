import { downloadsText } from '@/lib/downloads'
import { countedOn, dayText, downloads } from '@/lib/site'

/** Nothing until there are enough downloads. needs-build.ts looks for the date. */
export function DownloadCount() {
  const text = downloadsText(downloads)
  if (!text) return null
  return (
    <p data-counted={countedOn} className="mt-4 text-[0.9375rem] font-semibold">
      {text}, counted on {dayText(countedOn)}.
    </p>
  )
}
