import { BothApps } from '@/components/both-apps'
import { DownloadButtons } from '@/components/download-buttons'
import { Hero } from '@/components/hero'
import { JoiningLines, LinesFromAbove } from '@/components/joining-lines'
import { Page } from '@/components/page'
import { Bullets, Row, Rows, TextLink } from '@/components/parts'
import { SiteTiles } from '@/components/site-tiles'
import { Tour } from '@/components/tour'
import { formatBytes } from '@app/format-bytes'
import {
  ADDRESS,
  android,
  APP_NAME,
  hasMoreSites,
  hasSites,
  isAndroidAhead,
  isPcAhead,
  newest,
  pageMetadata,
  PROJECT,
  shownSites,
  systems,
} from '@/lib/site'

const device = android ? 'PC or phone' : 'PC'

const description = `Grabmux is a free app for ${systems}. Paste the link of a public ${hasMoreSites ? 'video from YouTube, TikTok or another site' : 'YouTube video'} that you own or may save, choose the quality, and it saves the file to your ${device}.`

export const metadata = pageMetadata({
  path: '/',
  title: `Grabmux for ${systems}: save ${hasSites ? 'public' : 'your YouTube'} videos as files`,
  description,
})

/** Tells search engines what the page is about. It has no rating, because there are no reviews. */
const FACTS = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: APP_NAME,
  description,
  url: ADDRESS,
  applicationCategory: 'MultimediaApplication',
  operatingSystem: android ? 'Windows 11, Android 10 or newer' : 'Windows 11',
  softwareVersion: newest.version,
  downloadUrl: newest.url,
  fileSize: formatBytes(newest.bytes),
  license: 'https://www.gnu.org/licenses/gpl-3.0.html',
  offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
}

/** Behind what the published Android app cannot do yet. */
const ONLY_PC = isPcAhead ? ' For now, only on Windows.' : ''

const WIDTH = 'mx-auto max-w-[1180px] px-5'

export default function HomePage() {
  return (
    <Page path="/">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FACTS).replace(/</g, '\\u003c') }}
      />

      <Hero />

      <section className="bg-muted">
        <div className={`${WIDTH} py-16 lg:py-24`}>
          <h2 className="mb-10 title-part">Three steps, and you see each one</h2>
          <Tour />
        </div>
      </section>

      {android && <BothApps app={android} />}

      <section className="bg-muted">
        <div className={`${WIDTH} py-16 lg:py-24`}>
          <div className="mb-12 grid gap-x-14 gap-y-5 lg:grid-cols-2 lg:items-end">
            <h2 className="title-part">Picture and sound become one file</h2>
            <p>
              {hasSites ? 'YouTube and many other sites keep their' : 'YouTube keeps its'} best
              picture and {hasSites ? 'their' : 'its'} best sound apart. Grabmux downloads both,
              joins them and converts nothing, so the file holds exactly what the site sent. Then it
              checks the file for picture, sound and length before it tells you that it is saved.
            </p>
          </div>
          <JoiningLines />
        </div>
      </section>

      <div className={`${WIDTH} grid gap-x-14 gap-y-16 py-16 lg:grid-cols-2 lg:py-24`}>
        <section>
          <h2 className="mb-8 title-part">What it saves</h2>
          <Rows>
            <Row isNarrow level={3} name="The best quality, or the one you pick">
              <p>
                As MP4 or MKV. If a player cannot open the file, choose “Plays anywhere” to get an
                MP4 that most players can open.
              </p>
            </Row>
            <Row isNarrow level={3} name="Only the sound">
              <p>
                In its original format or as M4A. Neither is converted.
                {hasSites && ' You can also have it converted to MP3.'}
                {isAndroidAhead && ' The Android app can also convert it to MP3.'}
              </p>
            </Row>
            <Row isNarrow level={3} name="Subtitles">
              <p>In the languages you choose, beside the video or inside it.</p>
            </Row>
            {hasSites && (
              <>
                <Row isNarrow level={3} name="Playlists and channels">
                  <p>
                    Choose the videos you want. They get a folder of their own, and the queue goes
                    on where it was after a restart.{ONLY_PC}
                  </p>
                </Row>
                <Row isNarrow level={3} name="A part of a video">
                  <p>
                    Set a start and an end, take single chapters, or save each chapter as a file.
                    {ONLY_PC}
                  </p>
                </Row>
                <Row isNarrow level={3} name="Streams that are still running">
                  <p>
                    Record from now on, from YouTube, Twitch, Kick, TikTok and Facebook. “Stop and
                    save” ends it.{ONLY_PC}
                  </p>
                </Row>
              </>
            )}
            <Row isNarrow level={3} name="Several videos in a row">
              <p>
                Paste up to 100 links at once. The queue saves them one after another, and one video
                that fails does not hold up the rest.
              </p>
            </Row>
            <Row isNarrow level={3} name="Downloads that were interrupted">
              <p>
                After a lost connection, a restart or a crash, a download goes on from where it
                stopped.
              </p>
            </Row>
          </Rows>
        </section>

        <div className="space-y-16">
          {hasMoreSites && (
            <section>
              <h2 className="title-part">Works with {shownSites.length} sites</h2>
              <p className="mt-5 mb-8 max-w-[56ch] text-muted-foreground">
                Choose one to see what works there and when we last tried it. Grabmux does not
                belong to any of them, and none has approved it.
                {isPcAhead && ' On a phone, it knows the first four for now.'}
              </p>
              <SiteTiles />
            </section>
          )}
          <section>
            <h2 className="mb-8 title-part">What it does not do</h2>
            <Rows>
              <Row isNarrow level={3} name="Videos it leaves alone">
                <Bullets>
                  <li>Private, members-only and purchased videos</li>
                  <li>Copy-protected (DRM) videos</li>
                  {!hasSites && <li>Whole playlists, channels and live streams</li>}
                  {isPcAhead && <li>On a phone for now: playlists, channels and live streams</li>}
                  {!hasSites && (
                    <li>
                      {isAndroidAhead ? 'On Windows, videos' : 'Videos'} from sites other than
                      YouTube
                      {isAndroidAhead && (
                        <>
                          . The Android app saves from{' '}
                          <TextLink href="/sites">TikTok, Facebook and Instagram</TextLink> too
                        </>
                      )}
                    </li>
                  )}
                </Bullets>
              </Row>
              <Row isNarrow level={3} name="YouTube’s bot check">
                <p>
                  YouTube may ask for proof that you are not a bot. Grabmux cannot prevent this, and
                  on some connections it can stop every video.{' '}
                  <TextLink href="/help/bot-check">What you can do then</TextLink>
                </p>
              </Row>
              <Row isNarrow level={3} name="Collecting data">
                <p>
                  Grabmux has no server, no account and no telemetry. Your settings, queue and
                  history stay on your {device}.{' '}
                  <TextLink href="/privacy">What it contacts, and why</TextLink>
                </p>
              </Row>
            </Rows>
          </section>
        </div>
      </div>

      <section className="overflow-hidden bg-muted">
        <div className={`${WIDTH} grid gap-x-14 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]`}>
          <div className="py-16 lg:py-24">
            <h2 className="title-part">Free, and open to read</h2>
            <p className="mt-5 max-w-[58ch]">
              Grabmux is free software under the GNU General Public License. Anyone can{' '}
              <TextLink href={PROJECT}>read its source code</TextLink>, check what it does and
              change it.
            </p>
            <p className="mt-4 max-w-[58ch]">
              We test it with a list of real videos and publish what comes out, good or bad.{' '}
              <TextLink href="/reliability">See the test results</TextLink>
            </p>
            <div className="mt-8">
              <DownloadButtons />
            </div>
            <p className="mt-4 max-w-[58ch] text-[15px]">
              Download only videos you own or have permission to save.
            </p>
          </div>
          <div className="relative max-lg:hidden">
            <LinesFromAbove className="absolute inset-x-0 top-0 mx-auto h-full min-h-[430px]" />
          </div>
        </div>
      </section>
    </Page>
  )
}
