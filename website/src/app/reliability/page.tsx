import { OLD_AFTER_DAYS } from '@app/facts/engines/age'
import { triedOf } from '@app/facts/engines/result'
import { DocsPage } from '@/components/docs-page'
import { Heading, OnThisPage } from '@/components/on-this-page'
import { Bullets, TextLink } from '@/components/parts'
import { TestResultFacts } from '@/components/test-result'
import { placesOf } from '@/lib/place-name'
import { RESULTS } from '@/lib/results'
import { android, dayText, newest, pageMetadata, PROJECT } from '@/lib/site'

const PAGE = {
  path: '/reliability',
  title: 'Does Grabmux save videos reliably? Our test results',
  description:
    'The results of our own download tests, good and bad: the date, the versions, how many of the videos were saved, what failed and why.',
  heading: 'Test results',
}
export const metadata = pageMetadata(PAGE)

const HEADINGS = [
  'Windows',
  'Android',
  'How we test',
  'Quote a result',
  'What it cannot tell you',
  'Older results',
]
const today = new Date()
const latest = (app: 'Windows' | 'Android') => RESULTS.find((result) => result.app === app)
const windows = latest('Windows')
const phone = latest('Android')
const older = RESULTS.filter((result) => result !== windows && result !== phone)

export default function ReliabilityPage() {
  return (
    <DocsPage {...PAGE} headings={HEADINGS}>
      <article>
        <h1>{PAGE.heading}</h1>
        <OnThisPage places={placesOf(HEADINGS)} isAtSide />
        <p className="lead">
          {windows &&
            `On ${dayText(windows.date)}, Grabmux ${windows.appVersion} for Windows${windows.appVersion.startsWith('0.') ? ', from before the first published version,' : ''} saved ${windows.saved} of ${triedOf(windows)} videos in our own test, on ${windows.connection === 'home' ? 'a home' : 'a mobile'} internet connection and ${windows.signedIn ? 'signed in to YouTube with a test account' : 'without a sign-in'}. `}
          We write down every result, good or bad, and mark one that is older than {OLD_AFTER_DAYS}{' '}
          days.
        </p>
        <section>
          <Heading>Windows</Heading>
          {windows ? (
            <TestResultFacts result={windows} newest={newest.version} today={today} isLatest />
          ) : (
            <p>There is no result yet.</p>
          )}
        </section>
        <section>
          <Heading>Android</Heading>
          {phone ? (
            <TestResultFacts result={phone} newest={android.version} today={today} isLatest />
          ) : (
            <p>There is no result yet. The test on a real phone has not been made.</p>
          )}
        </section>
        <section>
          <Heading>How we test</Heading>
          <Bullets>
            <li>
              The list has 50 public videos and Shorts by Blender and NASA, from under a minute to
              more than an hour and a half.
            </li>
            <li>
              It asks for the best quality, for certain resolutions, for “Plays anywhere” and for
              the sound alone.
            </li>
            <li>
              A video counts as saved when the file has picture and sound, or only sound where that
              was asked for, and the right length, resolution and format.
            </li>
            <li>The maker of Grabmux runs the test at home. Nobody else has checked it.</li>
          </Bullets>
        </section>
        <section>
          <Heading>Quote a result</Heading>
          <p>
            You may quote these numbers with a link to this page. Please name the day, the version
            and the connection with them. How we choose the videos and count is in the{' '}
            <TextLink href={`${PROJECT}/blob/main/docs/reliability.md`}>
              description of the test on GitHub
            </TextLink>
            .
          </p>
        </section>
        <section>
          <Heading>What it cannot tell you</Heading>
          <p>
            Another connection, another day or other videos can give another result. YouTube may
            also ask for proof that you are not a bot. Grabmux cannot prevent that, and on some
            connections it stops every video.{' '}
            <TextLink href="/help/bot-check">What you can do then</TextLink>
          </p>
        </section>

        <section id="older">
          <Heading>Older results</Heading>
          {older.length > 0 ? (
            older.map((result) => (
              <section key={result.app + result.date}>
                <h3>{`${result.app}, ${dayText(result.date)}`}</h3>
                <TestResultFacts result={result} today={today} />
              </section>
            ))
          ) : (
            <p>There are none yet. Later, every earlier result stays here.</p>
          )}
        </section>
      </article>
    </DocsPage>
  )
}
