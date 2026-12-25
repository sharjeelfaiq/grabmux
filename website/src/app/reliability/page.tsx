import { OLD_AFTER_DAYS } from '@app/reliability/age'
import { Page } from '@/components/page'
import { Bullets, Row, Rows, TextLink, TextPage } from '@/components/parts'
import { TestResultFacts } from '@/components/test-result'
import { RESULTS } from '@/lib/results'
import { android, dayText, newest, pageMetadata } from '@/lib/site'

export const metadata = pageMetadata({
  path: '/reliability',
  title: 'Does Grabmux save videos reliably? Our test results',
  description:
    'The results of our own download tests, good and bad: the date, the versions, how many of the videos were saved, what failed and why.',
})

const today = new Date()
const latest = (app: 'Windows' | 'Android') => RESULTS.find((result) => result.app === app)
const windows = latest('Windows')
const phone = android ? latest('Android') : undefined
const older = RESULTS.filter(
  (result) => result !== windows && result !== phone && (android || result.app === 'Windows'),
)

export default function ReliabilityPage() {
  return (
    <Page path="/reliability">
      <TextPage
        title="Test results"
        intro={
          <p>
            We test Grabmux with a list of real videos and write down what comes out, good or bad. A
            result older than {OLD_AFTER_DAYS} days is marked.
          </p>
        }
      >
        <Rows>
          <Row name="Windows">
            {windows ? (
              <TestResultFacts result={windows} newest={newest.version} today={today} isLatest />
            ) : (
              <p>There is no result yet.</p>
            )}
          </Row>
          {android && (
            <Row name="Android">
              {phone ? (
                <TestResultFacts result={phone} newest={android.version} today={today} isLatest />
              ) : (
                <p>There is no result yet. The test on a real phone has not been made.</p>
              )}
            </Row>
          )}
          <Row name="How we test">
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
                A video counts as saved when the file has picture and sound, or only sound where
                that was asked for, and the right length, resolution and format.
              </li>
              <li>The maker of Grabmux runs the test at home. Nobody else has checked it.</li>
            </Bullets>
          </Row>
          <Row name="What it cannot tell you">
            <p>
              Another connection, another day or other videos can give another result. YouTube may
              also ask for proof that you are not a bot. Grabmux cannot prevent that, and on some
              connections it stops every video.{' '}
              <TextLink href="/help/bot-check">What you can do then</TextLink>
            </p>
          </Row>
        </Rows>

        <h2
          id="older"
          className="mt-16 mb-6 font-display text-[32px] leading-[1.1] font-semibold md:text-[42px]"
        >
          Older results
        </h2>
        {older.length > 0 ? (
          <Rows>
            {older.map((result) => (
              <Row
                key={result.app + result.date}
                level={3}
                name={`${result.app}, ${dayText(result.date)}`}
              >
                <TestResultFacts result={result} today={today} />
              </Row>
            ))}
          </Rows>
        ) : (
          <p>There are none yet. Later, every earlier result stays here.</p>
        )}
      </TextPage>
    </Page>
  )
}
