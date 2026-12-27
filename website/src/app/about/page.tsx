import { DownloadButtons } from '@/components/download-buttons'
import { Page } from '@/components/page'
import { Row, Rows, TextLink } from '@/components/parts'
import { FEEDBACK_PAGE, has, CONTACT, MAKER, pageMetadata, PROJECT, REPORT_PAGE } from '@/lib/site'

const PAGE = {
  path: '/about',
  title: 'Who makes Grabmux, and why: the story of one bad day',
  description:
    'A day of failed downloads led to Grabmux. Who makes it, how it is built with an AI assistant and tested, and where to ask a question.',
  heading: 'Download failed. Again.',
}
export const metadata = pageMetadata(PAGE)

/**
 * The owner wrote and approved this story (GM-395). It stays word for word. Only the sentences about
 * the terminal and AI apps wait for a published version that has them.
 */
function Story() {
  return (
    <div className="story-text">
      <h1>{PAGE.heading}</h1>
      <p className="hook">Three words that could stop our whole day.</p>
      <p>
        My team makes YouTube videos for clients. No clips, no video. And our clips came through
        yt-dlp, a free command-line tool: brilliant when it worked, a wall of red text when it
        didn&apos;t.
      </p>
      <p>So on December 22, 2026, I stopped retrying and started building.</p>
      <p>
        Four days later, Grabmux was out: a free app for Windows and Android that saves public
        videos. yt-dlp still works inside, but its best features are now buttons, not commands, and
        every file gets checked.
        {has('terminal') &&
          has('aiApps') &&
          " Live in the terminal? There's a CLI. Work with AI? Connect it through MCP."}
      </p>
      <p>I&apos;m {MAKER.name}, and this is the tool I wished we&apos;d had.</p>
      <p className="done">Download complete. Finally.</p>
      <DownloadButtons />
      <p className="rule">Download only videos you own or have permission to save.</p>
    </div>
  )
}

export default function AboutPage() {
  return (
    <Page {...PAGE}>
      <div className="mx-auto max-w-[1180px] px-5 pt-12 pb-24 md:pt-20">
        <Story />
        <Rows>
          <Row name="How it is made">
            <p>
              Much of the code was written with an AI assistant (Claude). Sharjeel decides what goes
              in. Every change is tested automatically before it becomes part of Grabmux, and{' '}
              <TextLink href={PROJECT}>the source code and all changes</TextLink> are open on GitHub.
            </p>
            <p>
              We also test the published versions with a list of real videos and publish what comes
              out. <TextLink href="/reliability">See the test results</TextLink>
            </p>
          </Row>
          <Row name="How the texts of this website are checked">
            <p>
              An AI assistant helps to write these texts too. The names of buttons, the messages, the
              sites and the version numbers are compared with the app by automatic tests. Statements
              about other companies link to their own pages where that is possible.
            </p>
            <p>
              If you find a mistake, <TextLink href="/docs/report-a-problem">tell us</TextLink> and
              name the page.
            </p>
          </Row>
          <Row name="Where to ask">
            <dl className="divide-y divide-border border-y border-border">
              {[
                REPORT_PAGE && [
                  'A problem or a wish, without an account',
                  <TextLink key="form" href={REPORT_PAGE}>
                    The form at Tally, a company in Belgium
                  </TextLink>,
                ],
                [
                  'A problem or a wish, with an account at GitHub',
                  <>
                    <TextLink href={FEEDBACK_PAGE}>The feedback form on GitHub</TextLink>. Everybody
                    can read it.
                  </>,
                ],
                [
                  'A question about privacy or copyright',
                  <>
                    <TextLink href={CONTACT}>An issue on GitHub</TextLink>. Everybody can read it, so
                    leave private things out.
                  </>,
                ],
                [
                  'Other work of the maker',
                  <TextLink key="maker" href={MAKER.address}>
                    {MAKER.name} on GitHub
                  </TextLink>,
                ],
              ]
                .filter((row) => row !== '' && row !== null && row !== false)
                .map((row) => {
                  const [what, where] = row as [string, React.ReactNode]
                  return (
                    <div key={what} className="grid gap-x-6 py-3 sm:grid-cols-2">
                      <dt className="font-semibold">{what}</dt>
                      <dd>{where}</dd>
                    </div>
                  )
                })}
            </dl>
          </Row>
        </Rows>
      </div>
    </Page>
  )
}
