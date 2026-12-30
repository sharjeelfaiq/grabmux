import type { ReactNode } from 'react'
import { REPORT_FACTS } from '@app/facts/problems/reports'
import { LegalPage } from '@/components/legal-page'
import { Bullets, Row, TextLink } from '@/components/parts'
import { Planned } from '@/components/planned'
import { VisitsRow } from '@/components/visits-row'
import type { FunctionName } from '@/lib/functions'
import { CONTACT, forNow, has, isPcAhead, pageMetadata, REPORT_PAGE } from '@/lib/site'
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
const SERVERS: { server: string; why: ReactNode; of?: FunctionName }[] = [
  {
    server: 'www.youtube.com',
    why: `The details and the subtitles of a video. In versions that can search YouTube, also the words you search for, only when you press the button${
      has('look')
        ? '. After a lost connection, also whether the internet is back, if GitHub does not answer'
        : ''
    }`,
  },
  { server: '*.googlevideo.com', why: 'The picture and the sound of a video' },
  { server: 'i.ytimg.com', why: 'The small picture of a video' },
  {
    server: 'api.github.com',
    why: has('keepWorking')
      ? 'Looks for a new yt-dlp or Deno, at each start. If you switched on that they renew themselves, also once a day and after a video that could not be read. On Android it looks for a new Grabmux in place of Deno'
      : 'Looks for a new yt-dlp, on Windows also Deno and on Android also Grabmux, at each start',
  },
  {
    server: 'raw.githubusercontent.com',
    why: 'In versions that show such notices: looks for a notice about a problem that everyone has, at each start and after a failed download',
  },
  {
    server: 'sponsor.ajay.app',
    why: 'In versions that can mark or remove sponsor parts, and only after you turn that on: asks SponsorBlock about YouTube videos, with the first four characters of a code made from the video ID',
  },
  {
    server: 'github.com',
    why: `Looks for a new Grabmux on Windows, at each start${
      has('look') ? '. After a lost connection, also whether the internet is back' : ''
    }`,
  },
  {
    server: 'The site of a saved video',
    why: 'Asks the site for the subtitles of a video that you save, once, to keep its text',
    of: 'searchText',
  },
  {
    server: 'The site of a list you follow',
    why: 'Looks for new videos once a day or once a week, only if you chose that. A sign-in is never sent for it',
    of: 'followAlone',
  },
  {
    server: 'A fixed address of ours',
    why: 'Looks for a small signed repair for a site, together with a new yt-dlp and after a video that failed. It is not told which video that was',
    of: 'siteRepair',
  },
]
const shownServers = SERVERS.filter(({ of }) => !of || has(of))

/** What the model for the search is for. Each of the two can come first. */
const SEARCHED = [
  ...(has('searchByPicture') ? ['what can be seen in them'] : []),
  ...(has('searchByMeaning') ? ['what was meant'] : []),
].join(' or by ')

export default function PrivacyPage() {
  return (
    <LegalPage
      page={PAGE}
      title="Privacy"
      intro={
        visitsId
          ? 'Neither this website nor the app has accounts or advertising. The website counts your visits only if you allow it, and the app sends us nothing.'
          : 'Neither this website nor the app has accounts or advertising, and neither sends us statistics about you.'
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
        {has('store') && (
          <p>
            If you take Grabmux from the Microsoft Store, Microsoft receives such details instead,
            under its own privacy statement.
            <Planned of="store" />
          </p>
        )}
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
          {has('look') && (
            <li>
              the last 10 errors of Grabmux and how your last 100 downloads ended, without links or
              names of videos
            </li>
          )}
          {has('follow') && (
            <li>the channels and playlists that you follow, and which of their videos are known</li>
          )}
          {has('goOnWatching') && (
            <li>for a long video or recording, the place where you stopped</li>
          )}
          {has('searchText') && (
            <li>the text of saved videos that have subtitles, unless you switch that off</li>
          )}
          {has('aiSearch') && <li>the last 20 things that AI apps did</li>}
          <li>the videos you save</li>
        </Bullets>
        <p>
          You can delete all of this, except the videos, when you{' '}
          <TextLink href="/download#remove">remove Grabmux</TextLink>. On Android, removing the app
          always deletes them.
        </p>
        {has('searchText') && (
          <p>
            You can delete the texts in Settings, under “Text of saved videos”. The text of a video
            also goes when you take the video out of the history.
          </p>
        )}
        {has('lists') && (
          <p>
            For a video that you take out of the history, Grabmux keeps its ID, quality, file and
            time, to mark it when you see it again. “Forget these videos” in Settings deletes that.
            {forNow('lists')}
          </p>
        )}
        {has('whatItCanDo') && (
          <p>
            To show a hint when it fits, Grabmux counts a few things on your device, such as how
            many links you pasted. No link and no title is in it, and it is sent to nobody.
          </p>
        )}
        {has('listen') && (
          <p>
            {has('goOnWatching')
              ? 'The place where you stopped goes with the history, and “Forget the place” in the menu of a video removes it. '
              : 'For a long recording, Grabmux remembers where you stopped. '}
            Grabmux does not note what you watched or heard, when or how often.
          </p>
        )}
        {has('backup') && (
          <p>
            The copy for another device is a file that you save yourself, and Grabmux sends it
            nowhere. It has no sign-ins, but it is not encrypted. Whoever has it can read your
            history{has('searchText') && ', and the texts of your videos if you added them'}.
            {forNow('backup')}
          </p>
        )}
        {SEARCHED && (
          <p>
            To search your saved videos by {SEARCHED}, Grabmux downloads a model once, a file that
            the search needs. It does so only when you choose it. Your videos, your questions and
            the results stay on your device.
            <Planned of={has('searchByPicture') ? 'searchByPicture' : 'searchByMeaning'} />
          </p>
        )}
      </Row>
      <Row name="What the app may read and show">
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
        {has('android8') && (
          <p>
            On Android 8 and 9, Grabmux asks whether it may write to your storage when it saves the
            first file. Newer versions of Android do not need that.
            <Planned of="android8" />
          </p>
        )}
        <p>
          A notification can name the video that was saved
          {has('noticeSteps') && ', and on a phone it also shows its picture'}. Other apps can see
          it if you let them read notifications.
          {has('listen') &&
            ' While saved sound plays, the lock screen and connected devices, such as a car radio, can show its title and picture.'}
        </p>
      </Row>
      {has('send') && (
        <Row name="Sending to another device">
          <p>
            When you send videos between your phone and your PC, they go straight from one to the
            other in your home network, encrypted. No server takes part, and the other device has to
            say yes.
          </p>
          <p>
            The PC can be reached only while its window for sending is open. Both devices keep the
            name and the last address of the other one, until you remove it in Settings.
          </p>
          {has('sendToPhone') && (
            <p>
              Videos can also go straight from one phone to another, over a Wi-Fi link that the two
              phones make. Android asks you for a permission for that. Before Android 13 it is the
              one for your location, but Grabmux never reads where you are.
              <Planned of="sendToPhone" />
            </p>
          )}
          {has('sendAnywhere') && (
            <p>
              Without a common network, one device makes a Wi-Fi of its own for the time of sending.
              With Bluetooth, your phone and Windows send the file themselves, without the
              encryption of Grabmux.
              <Planned of="sendAnywhere" />
            </p>
          )}
          {has('sendToPc') && (
            <p>
              While you send or receive, other devices in your network can see that a PC with
              Grabmux is there. They see a neutral name, not the name of your PC or yours.
              <Planned of="sendToPc" />
            </p>
          )}
          {has('sendAnyFile') && (
            <p>
              You can also send photos, videos and sounds that Grabmux did not save. It sees only
              the files that you pick. A photo can hold the place where it was taken, and you can
              leave that out.
              <Planned of="sendAnyFile" />
            </p>
          )}
        </Row>
      )}
      {has('aiApps') && (
        <Row name="AI apps">
          <p>
            On a PC, you can let AI apps like Claude read and save videos
            {has('aiSearch') && ', search YouTube and list the videos of a channel'}. It is off at
            first. What such an app asks for, like titles, texts and the path of a saved file, goes
            to the company behind it, under its privacy policy.
          </p>
          {has('aiSearch') && (
            <p>
              If you allow it with a second switch, an AI app can search your saved videos and see
              single pictures of them. What it finds goes to the AI app and to the company behind
              it.
            </p>
          )}
          <p>
            <TextLink href="/docs/what-an-ai-app-can-do">What an AI app can do</TextLink>
          </p>
        </Row>
      )}
      <Row name="Servers that the app contacts">
        <p>These servers receive your IP address, as with any visit in a browser:</p>
        <dl className="divide-y divide-border border-y border-border">
          {shownServers.map(({ server, why, of }) => (
            <div key={server} className="grid gap-x-6 py-2 sm:grid-cols-[13rem_1fr]">
              <dt className={server.includes(' ') ? 'font-semibold' : 'font-semibold break-all'}>
                {server}
              </dt>
              <dd className="text-muted-foreground">
                {why}
                {of && <Planned of={of} />}
              </dd>
            </div>
          ))}
        </dl>
        <p>
          An update also comes from the server that GitHub sends files from. yt-dlp chooses the
          addresses at YouTube itself, so a new version of it can use others. Google&apos;s privacy
          policy applies to what YouTube receives.
        </p>
        {has('proxy') && (
          <p>
            “Test the connection” in Settings asks www.youtube.com and github.com, only when you
            press it.{forNow('proxy')}
          </p>
        )}
        <p>
          For a video from another site, Grabmux contacts that site and the servers that the site
          keeps its videos and pictures on, instead of YouTube&apos;s. The privacy policy of that
          site applies to what it receives.
        </p>
      </Row>
      <Row name="The optional YouTube sign-in">
        <p>
          Grabmux works without it and offers it only after YouTube&apos;s bot check has stopped a
          download
          {has('ageLimit') && `, or ${isPcAhead ? 'on Windows ' : ''}for a video with an age limit`}
          . If you use it, Grabmux keeps an encrypted copy of the sign-in on your PC or phone and
          sends it only to YouTube. While it reads a video there is a readable copy there, which is
          deleted straight after. You can delete the sign-in in Settings.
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
