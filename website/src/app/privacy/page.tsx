import { REPORT_FACTS } from '@app/reports'
import { LegalPage } from '@/components/legal-page'
import { Bullets, Row, TextLink } from '@/components/parts'
import { VisitsRow } from '@/components/visits-row'
import { CONTACT, has, pageMetadata, REPORT_PAGE } from '@/lib/site'
import { visitsId } from '@/lib/visits'

const PAGE = {
  path: '/privacy',
  title: 'Privacy: what Grabmux sends, and to whom',
  description: visitsId
    ? 'What this website and the Grabmux app do with data: no accounts, no telemetry, visits counted only if you allow it, and which servers are contacted.'
    : 'What this website and the Grabmux app do with data: no accounts, no cookies, no statistics and no telemetry, and which servers are contacted.',
}
export const metadata = pageMetadata(PAGE)

/** docs/security.md, Network contacts. */
const SERVERS = [
  [
    'www.youtube.com',
    'The details and the subtitles of a video. In versions that can search YouTube, also the words you search for, only when you press the button',
  ],
  ['*.googlevideo.com', 'The picture and the sound of a video'],
  ['i.ytimg.com', 'The small picture of a video'],
  [
    'api.github.com',
    'Looks for a new yt-dlp, on Windows also Deno and on Android also Grabmux, at each start',
  ],
  [
    'raw.githubusercontent.com',
    'In versions that show such notices: looks for a notice about a problem that everyone has, at each start and after a failed download',
  ],
  [
    'sponsor.ajay.app',
    'In versions that can mark or remove sponsor parts, and only after you turn that on: asks SponsorBlock about YouTube videos, with the first four characters of a code made from the video ID',
  ],
  ['github.com', 'Looks for a new Grabmux on Windows, at each start'],
]
export default function PrivacyPage() {
  return (
    <LegalPage
      page={PAGE}
      title="Privacy"
      intro={
        visitsId
          ? 'Neither this website nor the app has accounts or advertising. The website counts your visits only if you allow it, and the app counts nothing.'
          : 'Neither this website nor the app has accounts, advertising or statistics about you.'
      }
    >
      <Row name="This website">
        <p>
          {visitsId ? 'Unless you allow it to count your visits, the' : 'The'} website sets no
          cookies and counts no visitors. Its pages load everything from the website itself.
        </p>
        <p>
          The start page has one field, “Open in Grabmux”. A small script in your browser checks the
          link and hands it to the app on your device. The docs have a search that works in your
          browser too. What you type in either of them is not sent to this website or to anyone
          else, and it is not kept.
        </p>
        <p>
          It is delivered by the company Vercel. Like every web host, Vercel receives your IP
          address, the page you ask for and what your browser says about itself. It works out your
          city and country from the address, and may keep all this in its logs for a time. See its{' '}
          <TextLink href="https://vercel.com/legal/privacy-notice">privacy notice</TextLink>.
        </p>
      </Row>
      {visitsId && <VisitsRow />}
      <Row name="The download and links to GitHub">
        <p>
          The apps, the source code and{' '}
          {REPORT_PAGE ? 'one of the two feedback forms' : 'the feedback form'} are on GitHub. When
          you open one of them, GitHub receives your IP address and similar details, under{' '}
          <TextLink href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
            its own privacy statement
          </TextLink>
          . GitHub counts how often each file is downloaded. What you write in
          {REPORT_PAGE ? ' that' : ' the feedback'} form is public.
        </p>
      </Row>
      {REPORT_PAGE && (
        <Row name="The form without an account">
          <p>
            You can report a problem in <TextLink href={REPORT_PAGE}>a form at Tally</TextLink>.
            Neither this website nor the app adds anything to it. Only what you write is sent. It
            asks what happened, for the app and its version. A log and a way to reach you are
            optional.
          </p>
          <p>
            {REPORT_FACTS} Before a problem goes to the public list on GitHub, private facts are
            taken out. When you open the form, Tally receives your IP address, as with any visit in
            a browser. It says that it does not store it with your answers, and that deleted answers
            leave its backups within another 90 days. See{' '}
            <TextLink href="https://tally.so/help/gdpr">what Tally says about data</TextLink>.
          </p>
          <p>
            Do you want your answers deleted sooner? Write that in the same form, with the day and
            the first words of your report.
          </p>
        </Row>
      )}
      <Row name="The app">
        <p>
          Grabmux runs on your PC or phone. There is no Grabmux server, no account, no telemetry and
          no crash reporting. These stay on your PC or phone:
        </p>
        <Bullets>
          <li>your settings, the queue and the list of unfinished downloads</li>
          <li>the history with small pictures of the videos, which you can clear</li>
          <li>logs for finding faults, which name the video</li>
          <li>the videos you save</li>
        </Bullets>
        <p>
          You can delete all of this, except the videos, when you{' '}
          <TextLink href="/download#remove">remove Grabmux</TextLink>. On Android, removing the app
          always deletes them.
        </p>
        <p>
          The Android app, and versions after 1.5 on Windows, can fill in a video link that you
          copied. For that, the app looks at the clipboard when you go to it. On Windows you can
          also choose to be told as soon as you copy a link, and then it looks every second while it
          is open. Only a video link is used. Anything else is ignored and never saved, logged or
          sent. You can switch this off in Settings.
        </p>
        {has('statuses') && (
          <p>
            On a phone, you can let Grabmux save WhatsApp statuses that you have watched. For that,
            you give it the right to read that one folder. It reads the folder only while its page
            is open, changes nothing in it, and sends nothing. The history keeps the name of a saved
            file, but not who posted it.
          </p>
        )}
        {has('listen') && (
          <p>
            For a long recording, Grabmux remembers where you stopped. It does not note what you
            watched or heard, when or how often.
          </p>
        )}
        {has('send') && (
          <p>
            When you send videos between your phone and your PC, they go straight from one to the
            other in your home network, encrypted. No server takes part, and the other device has to
            say yes.
          </p>
        )}
        {has('aiApps') && (
          <p>
            On a PC, you can let AI apps like Claude read and save videos. It is off at first. The
            titles, texts and file names that such an app asks for then go to the company behind it,
            under its privacy policy.{' '}
            <TextLink href="/docs/what-an-ai-app-can-do">What an AI app can do</TextLink>
          </p>
        )}
      </Row>
      <Row name="Servers that the app contacts">
        <p>These servers receive your IP address, as with any visit in a browser:</p>
        <dl className="divide-y divide-border border-y border-border">
          {SERVERS.map(([server, why]) => (
            <div key={server} className="grid gap-x-6 py-2 sm:grid-cols-[13rem_1fr]">
              <dt className="font-semibold break-all">{server}</dt>
              <dd className="text-muted-foreground">{why}</dd>
            </div>
          ))}
        </dl>
        <p>
          An update also comes from the server that GitHub sends files from. yt-dlp chooses the
          addresses at YouTube itself, so a new version of it can use others. Google&apos;s privacy
          policy applies to what YouTube receives.
        </p>
        <p>
          For a video from another site, Grabmux contacts that site and the servers that the site
          keeps its videos and pictures on, instead of YouTube&apos;s. The privacy policy of that
          site applies to what it receives.
        </p>
      </Row>
      <Row name="The optional YouTube sign-in">
        <p>
          Grabmux works without it and offers it only after YouTube&apos;s bot check has stopped a
          download. If you use it, Grabmux keeps an encrypted copy of the sign-in on your PC or
          phone and sends it only to YouTube. While it reads a video there is a readable copy there,
          which is deleted straight after. You can delete the sign-in in Settings.
        </p>
        <p>
          When another site shows a video only to people who are signed in, Grabmux offers the same
          for that site. Each sign-in is kept apart and sent only to its own site.
        </p>
      </Row>
      <Row name="Questions">
        <p>
          Ask <TextLink href={CONTACT}>in the public issues on GitHub</TextLink>. Everyone can read
          them, so leave out anything private.
          {REPORT_PAGE && (
            <>
              {' '}
              For something private, use{' '}
              <TextLink href={REPORT_PAGE}>the form without an account</TextLink>.
            </>
          )}
        </p>
      </Row>
    </LegalPage>
  )
}
