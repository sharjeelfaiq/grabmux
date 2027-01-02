import localFont from 'next/font/local'
import { Fragment, type ReactNode } from 'react'
import { formatBytes } from '@app/common/format-bytes'
import { SITES } from '@app/facts/sites/sites'
import { DownloadCount } from '@/components/download-count'
import { OpenField } from '@/components/open-field'
import { Page } from '@/components/page'
import { TextLink } from '@/components/parts'
import { ScreenPicture } from '@/components/shot'
import { Story } from '@/components/story'
import { ThreeSteps } from '@/components/three-steps'
import { WhatItSaves } from '@/components/what-it-saves'
import {
  android,
  DESCRIPTION,
  forNow,
  has,
  isPcAhead,
  newest,
  OLDEST_ANDROID,
  pageMetadata,
  PROJECT,
  shownSites,
  systems,
} from '@/lib/site'
import './home.css'

/** Here the typeface comes after the large picture, and then takes the place of the other letters (GM-522). */
const startLetters = localFont({
  src: '../../../shared/fonts/google-sans-latin.woff2',
  weight: '400 700',
  variable: '--font-letters-of-start',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
})

const PAGE = {
  path: '/',
  title: `Grabmux: save public videos on ${systems}`,
  description: DESCRIPTION,
}
export const metadata = pageMetadata(PAGE)

/** Both apps with what was saved, and the way to the guides. */
function Kept() {
  return (
    <section className="kept wrap">
      <h2>Then watch, listen and sort</h2>
      <div className="both">
        <div className="win pc">
          <ScreenPicture
            app="pc"
            screen="saved"
            alt="Saved videos in Grabmux on a PC, with the newest one large and the others beside it"
          />
        </div>
        <div className="win phone">
          <ScreenPicture
            app="phone"
            screen="listen"
            alt="Grabmux on a phone while it plays only the sound of a saved video, with speed and a time to stop by itself"
          />
        </div>
      </div>
      <div className="said">
        <p>
          Everything you saved is in Grabmux, with the newest video first. Press a picture to{' '}
          <TextLink href="/docs/watch">watch it</TextLink>, or{' '}
          <TextLink href="/docs/listen">listen with the screen off</TextLink>.
          {has('searchText') && (
            <>
              {' '}
              If you remember only a sentence,{' '}
              <TextLink href="/docs/search-what-is-said">search what is said</TextLink> in your
              videos.
            </>
          )}
          {forNow('watch')}
        </p>
        <p>
          <TextLink href="/docs/collections">Sort the videos into collections</TextLink>, and{' '}
          <TextLink href="/docs/send-between-phone-and-pc">
            send them between your phone and PC
          </TextLink>{' '}
          without a cloud.
          {has('favourites') && (
            <>
              {' '}
              A press on the heart puts a video into your{' '}
              <TextLink href="/docs/collections#favourites">favourites</TextLink>.
            </>
          )}
          {has('several') && (
            <>
              {' '}
              You can also{' '}
              <TextLink href="/docs/choose-several-videos">choose several at once</TextLink>.
            </>
          )}
        </p>
      </div>
    </section>
  )
}

function Sites() {
  return (
    <section className="sites wrap">
      <h2>It works with {shownSites.length} sites</h2>
      <p className="names">
        {shownSites.map((site, place) => (
          <Fragment key={site}>
            {place > 0 && (place === shownSites.length - 1 ? ' and ' : ', ')}
            <a href={`/sites#${site}`}>{SITES[site]}</a>
          </Fragment>
        ))}
      </p>
      <p className="fine">
        Press a name to see what works there. Grabmux does not belong to any of these sites, and
        none has approved it.
        {isPcAhead && ' On a phone, it knows the first four for now.'}
      </p>
    </section>
  )
}

/** The same Windows app, used by typing a command or through an AI app. */
function WithoutWindow() {
  return (
    <section className="without">
      <div className="wrap">
        <h2>On a PC, also without the window</h2>
        <div className="two">
          <div>
            <h3>In a terminal</h3>
            <p className="soft">
              {has('aiSearch') ? (
                <>
                  One command saves one video, or{' '}
                  <TextLink href="/docs/save-a-list-of-links">all links of a text file</TextLink>,
                  and prints where each file is.
                </>
              ) : (
                'One command saves one video and prints where the file is.'
              )}
            </p>
            <pre className="shell" tabIndex={0}>
              <code>
                {'> '}
                <mark>grabmux &quot;https://www.youtube.com/watch?v=sample_0001&quot;</mark>
                {'\n'}
                <span className="out">Building the Webb telescope</span>
                {'\nD:\\Videos\\Building the Webb telescope.mp4'}
              </code>
            </pre>
            <a className="more" href="/docs/save-from-a-terminal">
              Use the terminal
            </a>
          </div>
          <div>
            <h3>From an AI app</h3>
            <p className="soft">
              Claude and other apps that speak MCP can find and save videos for you, if you allow
              it.
              {has('aiSearch') && (
                <>
                  {' '}
                  With a second switch, they can also{' '}
                  <TextLink href="/docs/what-an-ai-app-can-do">
                    look into your saved videos
                  </TextLink>
                  .
                </>
              )}
            </p>
            <div className="talk">
              <p className="me">Save this video for me: youtube.com/watch?v=sample_0001</p>
              <p>“Building the Webb telescope” is saved. The file is in D:\Videos.</p>
            </div>
            <a className="more" href="/docs/set-up-claude">
              Set up Claude
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  {
    question: 'Which videos may I save?',
    answer: (
      <>
        <p>
          Your own, those with a free licence, and those whose owner said yes. That everyone can
          watch a video is not a permission.
        </p>
        <p>
          Grabmux leaves private, members-only, purchased and copy-protected videos alone.{' '}
          <TextLink href="/docs/videos-you-may-save">Read more</TextLink>
        </p>
      </>
    ),
  },
  {
    question: 'Is it really free?',
    answer: (
      <p>
        {
          'Yes, on Windows and on Android. There is no paid version and no test period, and no function costs extra.'
        }
      </p>
    ),
  },
  {
    question: 'Why does Windows warn me about the installer?',
    answer: (
      <p>
        It is not signed, so Windows does not know who made it. The guide shows how to check that
        your file is the one that was published.{' '}
        <TextLink href="/docs/install-on-windows">Install on Windows</TextLink>
      </p>
    ),
  },
  {
    question: 'What does Grabmux know about me?',
    answer: (
      <p>
        We get nothing. Grabmux has no server, no account and no telemetry. Your settings, queue and
        history stay on your PC or phone.{' '}
        <TextLink href="/privacy">What it contacts, and why</TextLink>
      </p>
    ),
  },
  {
    question: 'Why does YouTube ask whether I am a bot?',
    answer: (
      <p>
        YouTube decides this on its own servers. Grabmux cannot prevent it, and on some connections
        it can stop every video. <TextLink href="/help/bot-check">What you can do then</TextLink>
      </p>
    ),
  },
  {
    question: 'How reliable is it?',
    answer: (
      <p>
        We test it with a list of real videos and publish what comes out, good or bad.{' '}
        <TextLink href="/reliability">See the test results</TextLink>
      </p>
    ),
  },
  {
    question: 'Is there a version for iPhones or Macs?',
    answer: (
      <p>
        No. Grabmux runs on 64-bit Windows 11, and on phones and tablets with Android{' '}
        {OLDEST_ANDROID} or newer.{' '}
        <TextLink href="/docs/pc-and-phone">What differs between the two</TextLink>
      </p>
    ),
  },
  {
    question: 'Can I read the source code?',
    answer: (
      <p>
        Yes. Grabmux is free software under the GNU General Public License. Anyone can{' '}
        <TextLink href={PROJECT}>read its source code</TextLink>, check what it does and change it.
      </p>
    ),
  },
]

const Questions = () => (
  <section className="asks wrap">
    <h2>Common questions</h2>
    <div>
      {QUESTIONS.map(({ question, answer }) => (
        <details key={question} className="fold">
          <summary>
            <h3>{question}</h3>
          </summary>
          <div>{answer}</div>
        </details>
      ))}
    </div>
  </section>
)

function End() {
  return (
    <section className="end">
      <div className="wrap two">
        <div>
          <h2>Get Grabmux for both</h2>
          <div className="btns">
            <a className="on-yellow" href="/download">
              Get it for Windows
            </a>
            <a className="on-yellow" href="/download#android">
              Get it for Android
            </a>
          </div>
          <p className="fine">
            Windows: version {newest.version}, {formatBytes(newest.bytes)}, for 64-bit Windows 11.
            Android: version {android.version}, {formatBytes(android.bytes)}, for Android{' '}
            {OLDEST_ANDROID} or newer.
          </p>
          <p className="fine">
            <strong>Download only videos you own or have permission to save.</strong> YouTube’s
            terms generally prohibit downloading without permission, and copyright still applies.
          </p>
          <DownloadCount />
        </div>
        <OpenField systems={systems} />
      </div>
    </section>
  )
}

export default function HomePage() {
  return (
    <div className={`start-letters ${startLetters.variable}`}>
      <Page {...PAGE} kind="home">
        <Story />
        <ThreeSteps />
        {has('watch') && <Kept />}
        <WhatItSaves />
        <Sites />
        {has('terminal') && has('aiApps') && <WithoutWindow />}
        <Questions />
        <End />
      </Page>
    </div>
  )
}
