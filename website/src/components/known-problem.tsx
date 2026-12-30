import { longDay } from '@app/common/long-day'
import { outageText, outageTitle, type Outage } from '@app/facts/problems/outage'
import { Sign } from '@/components/sign'
import { APP_NAME } from '@/lib/site'

/** The same notice as in the apps, before all else on a page, so a screen reader says it first. A page cannot know which versions the reader has. */
export function KnownProblem({ outage }: { outage: Outage }) {
  const { windows, android, engine } = outage.fixedIn
  const fixes = [
    engine && `the download engine yt-dlp ${engine}`,
    windows && `${APP_NAME} ${windows} for Windows`,
    android && `${APP_NAME} ${android} for Android`,
  ].filter((fix) => fix !== null)
  return (
    <aside aria-label="Known problem" data-notice={outage.id} className="wide">
      <div className="problem">
        <Sign />
        <div>
          <p className="font-semibold">{outageTitle(outage)}</p>
          <p className="max-w-(--line)">
            {outageText(outage)}{' '}
            {fixes.length > 0
              ? `Fixed with ${fixes.join(' or ')}. You find updates in the app under Settings.`
              : 'There is no fix yet.'}{' '}
            This notice ends on {longDay(outage.until)} at the latest.
          </p>
        </div>
      </div>
    </aside>
  )
}
