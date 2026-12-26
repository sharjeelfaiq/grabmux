import { AppPicture, PhonePicture } from '@/components/app-picture'
import { JoiningLines, LinesFromAbove } from '@/components/joining-lines'
import { Page } from '@/components/page'
import { DownloadButtons } from '@/components/download-buttons'
import { OpenField } from '@/components/open-field'
import { Bullets, PermissionRule, Row, Rows, TextLink } from '@/components/parts'
import { Tour } from '@/components/tour'
import { formatBytes } from '@app/format-bytes'
import { outage } from '@/lib/outage'
import {
  ADDRESS,
  android,
  APP_NAME,
  hasSites,
  isAndroidAhead,
  newest,
  pageMetadata,
  PROJECT,
} from '@/lib/site'

const systems = android ? 'Windows 11 and Android' : 'Windows 11'
const device = android ? 'PC or phone' : 'PC'

const description = `Grabmux is a free app for ${systems}. Paste the link of a public YouTube video that you own or may save, choose the quality, and it saves the file to your ${device}.`

export const metadata = pageMetadata({
  path: '/',
  title: `Grabmux for ${systems}: save your YouTube videos as files`,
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

const WIDTH = 'mx-auto max-w-[1180px] px-5'

export default function HomePage() {
  return (
    <Page path="/">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FACTS).replace(/</g, '\\u003c') }}
      />

      <div
        className={`${WIDTH} grid gap-x-14 gap-y-10 pb-20 lg:grid-cols-[minmax(0,6fr)_minmax(0,7fr)] lg:pb-28`}
      >
        <div className="pt-12 md:pt-16 lg:pt-20">
          <h1 className="title-page">Save your YouTube videos and Shorts to your {device}</h1>
          <p className="mt-6 max-w-[46ch] text-[20px] leading-normal text-muted-foreground">
            Grabmux is a free app for {systems}. Paste a link, choose the quality, and get one file
            in up to the best quality that YouTube offers for the video.
          </p>
          <div className="mt-8">
            <DownloadButtons />
          </div>
          <p className="mt-4 max-w-[60ch] text-[15px] text-muted-foreground">
            {android ? (
              <>
                Windows: version {newest.version}, {formatBytes(newest.bytes)}, for 64-bit Windows
                11. Windows 10 has not been tested. Android: version {android.version},{' '}
                {formatBytes(android.bytes)}, for Android 10 or newer, tested on only one real phone
                so far. No account needed. There is no version for iPhones or Macs.
              </>
            ) : (
              <>
                Version {newest.version}, {formatBytes(newest.bytes)}, no account needed. It runs on
                PCs with 64-bit Windows 11, not on phones or Macs. Windows 10 has not been tested.
              </>
            )}
          </p>
          {hasSites && (
            <div className="mt-7">
              <OpenField systems={systems} />
            </div>
          )}
          <div className="mt-7">
            <PermissionRule />
          </div>
        </div>
        <div>
          <LinesFromAbove
            className={`mx-auto -mb-px block h-[180px] md:h-[240px] ${outage ? 'lg:h-[330px]' : 'lg:-mt-[72px] lg:h-[402px]'}`}
          />
          <div className="relative">
            <AppPicture
              screen="downloading"
              isFirst
              alt={
                hasSites
                  ? 'Grabmux while it downloads a video by NASA. It shows 42 percent, the speed and the time left. Beside it are the videos that come next.'
                  : 'Grabmux while it downloads a video by NASA. It shows 42 percent, the speed and the time left, and two lines for video and audio that join into one.'
              }
            />
            {android && (
              <div className="absolute top-[34%] right-[5%] w-[34%] max-lg:hidden">
                <PhonePicture alt="Grabmux for Android while it downloads the same video. It shows 63 percent." />
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="bg-muted">
        <div className={`${WIDTH} py-16 lg:py-24`}>
          <h2 className="mb-10 title-part">Three steps, and you see each one</h2>
          <Tour />
        </div>
      </section>

      <section className={`${WIDTH} py-16 lg:py-24`}>
        <div className="rounded-xl bg-primary px-6 py-10 text-primary-foreground md:px-12 md:py-14 lg:px-16">
          <div className="mb-12 grid gap-x-14 gap-y-5 lg:grid-cols-2 lg:items-end">
            <h2 className="title-part">Picture and sound become one file</h2>
            <p>
              YouTube keeps its best picture and its best sound apart. Grabmux downloads both, joins
              them and converts nothing, so the file holds exactly what YouTube sent. Then it checks
              the file for picture, sound and length before it tells you that it is saved.
            </p>
          </div>
          <JoiningLines />
        </div>
      </section>

      <div className={`${WIDTH} grid gap-x-14 gap-y-16 pb-16 lg:grid-cols-2 lg:pb-24`}>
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

        <section>
          <h2 className="mb-8 title-part">What it does not do</h2>
          <Rows>
            <Row isNarrow level={3} name="Videos it leaves alone">
              <Bullets>
                <li>Private, members-only and purchased videos</li>
                <li>Copy-protected (DRM) videos</li>
                <li>Whole playlists, channels and live streams</li>
                {!hasSites && (
                  <li>
                    {isAndroidAhead ? 'On Windows, videos' : 'Videos'} from sites other than YouTube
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
                Grabmux has no server, no account and no telemetry. Your settings, queue and history
                stay on your {device}.{' '}
                <TextLink href="/privacy">What it contacts, and why</TextLink>
              </p>
            </Row>
          </Rows>
        </section>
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
              <DownloadButtons isOnGrey />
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
