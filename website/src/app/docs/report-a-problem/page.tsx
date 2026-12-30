import { REPORT_FACTS, reportWords } from '@app/facts/problems/reports'
import { DocsPage, placeName, SeeAlso } from '@/components/docs-page'
import { If, Know, Press, To } from '@/components/guide-parts'
import { Bullets, Steps, TextLink } from '@/components/parts'
import { android, FEEDBACK_PAGE, hasOn, pageMetadata, REPORT_PAGE } from '@/lib/site'

const PAGE = {
  path: '/docs/report-a-problem',
  title: 'Report a problem with Grabmux, or suggest something',
  description:
    'Where to report a problem with Grabmux or suggest something, what helps us to find the cause, and what to leave out of a report.',
  heading: 'Report a problem',
}
export const metadata = pageMetadata(PAGE)

const HEADINGS = ['Send it', 'What helps us', 'What to leave out']

/** Where problems and wishes go. */
export default function ReportPage() {
  return (
    <DocsPage {...PAGE} headings={HEADINGS}>
      <article>
        <h1>{PAGE.heading}</h1>
        <p className="lead">
          Something does not work, or you miss something? Tell us
          {REPORT_PAGE ? ', with or without an account' : ' with a free GitHub account'}.
        </p>
        <section>
          <h2 id={placeName(HEADINGS[0]!)}>{HEADINGS[0]}</h2>
          <Bullets>
            {REPORT_PAGE && (
              <li>
                <TextLink href={REPORT_PAGE}>{reportWords.report}</TextLink>. It needs no account.{' '}
                {REPORT_FACTS}
              </li>
            )}
            <li>
              <TextLink href={FEEDBACK_PAGE}>{reportWords.github}</TextLink>. It needs a free GitHub
              account, and what you write there is public.
            </li>
          </Bullets>
          <p>
            In the app, you find it in <To name="feedback" />. Grabmux itself sends nothing.
            {/* The form at Tally is newer than Android 1.0.0, like the sites (GM-228). */}
            {REPORT_PAGE &&
              !hasOn('android', 'sites') &&
              ` The app for Android offers only the form on GitHub in version ${android.version}. You can open the other one from this page.`}
          </p>
        </section>
        <section>
          <h2 id={placeName(HEADINGS[1]!)}>{HEADINGS[1]}</h2>
          <Steps>
            <li>What you did, and what happened then.</li>
            <li>
              Your device: a PC or a phone, and its version of Windows or Android. The version of
              Grabmux is in <To name="versions" />.
            </li>
            <li>
              The log of the video, if there was a message.{' '}
              <If
                has="look"
                otherwise={
                  <>
                    <Press>Copy log</Press> is below it.
                  </>
                }
              >
                Press <Press>Log and report</Press> below it, then <Press>Copy log</Press>.
              </If>
            </li>
          </Steps>
          <If has="look">
            <p>
              If downloads fail often, <Press>Downloads and errors</Press> in{' '}
              <Press>Settings</Press>, <Press>Help</Press> has a short report. It has no links and
              no names of videos. Press <Press>Copy report</Press> and paste it into the form.
            </p>
          </If>
        </section>
        <section>
          <h2 id={placeName(HEADINGS[2]!)}>{HEADINGS[2]}</h2>
          <Know>
            <p>
              Read a log before you share it, because it names the video. Never send a password or a
              sign-in file.
            </p>
          </Know>
        </section>
        <SeeAlso
          pages={[
            { path: '/docs/messages', name: 'What the messages mean' },
            { path: '/docs/keep-it-up-to-date', name: 'Keep Grabmux up to date' },
          ]}
        />
      </article>
    </DocsPage>
  )
}
