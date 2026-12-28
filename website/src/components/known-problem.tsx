import { longDay } from '@app/common/long-day'
import { outageText, outageTitle, type Outage } from '@app/facts/problems/outage'
import { APP_NAME } from '@/lib/site'

/** The same notice as in the apps. A page cannot know which versions the reader has. */
export function KnownProblem({ outage }: { outage: Outage }) {
  const { windows, android, engine } = outage.fixedIn
  const fixes = [
    engine && `the download engine yt-dlp ${engine}`,
    windows && `${APP_NAME} ${windows} for Windows`,
    android && `${APP_NAME} ${android} for Android`,
  ].filter((fix) => fix !== null)
  return (
    <aside aria-label="Known problem" data-notice={outage.id} className="bg-muted">
      <div className="mx-auto max-w-[1180px] px-5 py-3">
        <p className="font-semibold">{outageTitle(outage)}</p>
        <p className="max-w-[80ch]">
          {outageText(outage)}{' '}
          {fixes.length > 0
            ? `Fixed with ${fixes.join(' or ')}. You find updates in the app under Settings.`
            : 'There is no fix yet.'}{' '}
          This notice ends on {longDay(outage.until)} at the latest.
        </p>
      </div>
    </aside>
  )
}
