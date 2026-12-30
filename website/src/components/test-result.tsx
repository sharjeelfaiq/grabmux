import { isOldResult, OLD_AFTER_DAYS } from '@app/facts/engines/age'
import { reasonText, triedOf, type TestResult } from '@app/facts/engines/result'
import { Bullets } from '@/components/parts'
import { dayText } from '@/lib/site'

const plural = (count: number) => (count === 1 ? 'video was' : 'videos were')

interface TestResultFactsProps {
  result: TestResult
  /** The newest published version of the same app. */
  newest?: string
  /** When the pages are made. */
  today: Date
  isLatest?: boolean
}

/** What one test found, good or bad. */
export function TestResultFacts({ result, newest, today, isLatest }: TestResultFactsProps) {
  const { date, appVersion, engineVersion, connection, signedIn, planned, saved } = result
  const { savedLower, failures, stopped } = result
  const tried = triedOf(result)
  const isOld = isLatest === true && isOldResult(date, today)
  return (
    <>
      <p className="text-[1.625rem] leading-tight font-bold tracking-[-0.02em]">
        {saved} of {tried} videos saved
      </p>
      {isOld && (
        <p data-old-result className="rounded-lg bg-muted px-5 py-4">
          This result is older than {OLD_AFTER_DAYS} days, so it says little about today.
        </p>
      )}
      <p>
        Tested on <time dateTime={date}>{dayText(date)}</time> with Grabmux {appVersion}
        {appVersion.startsWith('0.') && ', before the first published version,'} and the download
        engine yt-dlp {engineVersion}, on {connection === 'home' ? 'a home' : 'a mobile'} internet
        connection, {signedIn ? 'signed in to YouTube with a test account' : 'without a sign-in'}.
      </p>
      {stopped && (
        <p>
          The test ended after {tried} of {planned} videos
          {stopped === 'bot-check' && ', because YouTube asked for proof that we are not a bot'}
          {stopped === 'rate-limit' && ', because YouTube limited the connection'}.
        </p>
      )}
      {failures.length > 0 ? (
        <>
          <p>What failed:</p>
          <Bullets>
            {failures.map(({ kind, count }) => (
              <li key={kind}>
                {count} {count === 1 ? 'video' : 'videos'}: {reasonText(kind)}
              </li>
            ))}
          </Bullets>
        </>
      ) : (
        tried > 0 && <p>None of these videos failed.</p>
      )}
      {savedLower > 0 && (
        <p>
          {savedLower} {plural(savedLower)} saved with a lower resolution than the test asked for,
          because YouTube did not offer that one. They count as saved.
        </p>
      )}
      {isLatest && newest && newest !== appVersion && (
        <p className="text-muted-foreground">
          The newest version is {newest}. It has not had this test yet.
        </p>
      )}
    </>
  )
}
