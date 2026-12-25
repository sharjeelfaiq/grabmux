import { AppPicture } from '@/components/app-picture'
import { JoiningLines } from '@/components/joining-lines'
import { Page } from '@/components/page'
import { DownloadButtons } from '@/components/download-buttons'
import { OpenField } from '@/components/open-field'
import { Bullets, PermissionRule, Row, Rows, TextLink } from '@/components/parts'
import { formatBytes } from '@app/format-bytes'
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

const TITLE = 'font-display text-[32px] leading-[1.1] font-semibold md:text-[42px]'

export default function HomePage() {
  return (
    <Page path="/">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FACTS).replace(/</g, '\\u003c') }}
      />

      <div className="mx-auto grid max-w-[1120px] items-center gap-x-12 gap-y-10 px-5 pt-12 pb-16 md:pt-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pb-20">
        <div>
          <h1 className="font-display text-[42px] text-wrap leading-[1.04] font-semibold md:text-[56px]">
            Save your YouTube videos and Shorts to your {device}
          </h1>
          <p className="mt-5 max-w-[50ch] text-[19px] text-muted-foreground">
            Grabmux is a free app for {systems}. Paste a link, choose the quality, and get one file
            in up to the best quality that YouTube offers for the video.
          </p>
          <div className="mt-7">
            <DownloadButtons />
          </div>
          <p className="mt-3 text-[15px] text-muted-foreground">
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
        <AppPicture
          screen="downloading"
          isFirst
          alt={
            hasSites
              ? 'Grabmux while it downloads a video by NASA. It shows 42 percent, the speed and the time left. Beside it are the videos that come next.'
              : 'Grabmux while it downloads a video by NASA. It shows 42 percent, the speed and the time left, and two lines for video and audio that join into one.'
          }
        />
      </div>

      <section className="border-y border-border bg-sidebar">
        <div className="mx-auto max-w-[1120px] px-5 pt-14 pb-14 md:pt-16">
          <h2 className={`${TITLE} max-w-[20ch]`}>Picture and sound become one file</h2>
          <p className="mt-4 mb-14 max-w-[64ch]">
            YouTube keeps its best picture and its best sound apart. Grabmux downloads both, joins
            them and converts nothing, so the file holds exactly what YouTube sent. Then it checks
            the file for picture, sound and length before it tells you that it is saved.
          </p>
          <JoiningLines />
        </div>
      </section>

      <section className="mx-auto grid max-w-[1120px] items-center gap-x-12 gap-y-10 px-5 py-16 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:py-24">
        <AppPicture
          screen="video"
          alt={
            hasSites
              ? 'Grabmux with one video. The choices are its resolutions, plays anywhere and audio only, each with its size.'
              : 'The Download page of Grabmux with one video. The choices are best quality, a resolution, plays anywhere and audio only, each with its size.'
          }
        />
        <div className="max-lg:order-first">
          <h2 className={TITLE}>Three steps, and you see each one</h2>
          <ol className="mt-7 space-y-5">
            {[
              [
                'Paste the link',
                'Grabmux shows the title, the channel, the length and the picture before it downloads anything.',
              ],
              [
                'Choose the quality',
                'You see only the qualities that the video really has, with the size where YouTube gives it.',
              ],
              [
                'Press Download',
                'You see the percentage, the speed and the time left. Afterwards, open the file or its folder.',
              ],
            ].map(([step, text], index) => (
              <li key={step} className="grid grid-cols-[2.25rem_1fr]">
                <span aria-hidden className="font-display text-[28px] leading-none font-semibold">
                  {index + 1}
                </span>
                <div>
                  <h3 className="leading-snug font-semibold">{step}</h3>
                  <p className="text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-[1120px] px-5 pb-16 lg:pb-24">
        <h2 className={`${TITLE} mb-8`}>What it saves</h2>
        <Rows>
          <Row level={3} name="The best quality, or the one you pick">
            <p>
              As MP4 or MKV. If a player cannot open the file, choose “Plays anywhere” to get an MP4
              that most players can open.
            </p>
          </Row>
          <Row level={3} name="Only the sound">
            <p>
              In its original format or as M4A. Neither is converted.
              {hasSites && ' You can also have it converted to MP3.'}
              {isAndroidAhead && ' The Android app can also convert it to MP3.'}
            </p>
          </Row>
          <Row level={3} name="Subtitles">
            <p>In the languages you choose, beside the video or inside it.</p>
          </Row>
          <Row level={3} name="Several videos in a row">
            <p>
              Paste up to 100 links at once. The queue saves them one after another, and one video
              that fails does not hold up the rest.
            </p>
          </Row>
          <Row level={3} name="Downloads that were interrupted">
            <p>
              After a lost connection, a restart or a crash, a download goes on from where it
              stopped.
            </p>
          </Row>
        </Rows>
      </section>

      <section className="mx-auto max-w-[1120px] px-5 pb-16 lg:pb-24">
        <h2 className={`${TITLE} mb-8`}>What it does not do</h2>
        <Rows>
          <Row level={3} name="Videos it leaves alone">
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
          <Row level={3} name="YouTube’s bot check">
            <p>
              YouTube may ask for proof that you are not a bot. Grabmux cannot prevent this, and on
              some connections it can stop every video.{' '}
              <TextLink href="/help/bot-check">What you can do then</TextLink>
            </p>
          </Row>
          <Row level={3} name="Collecting data">
            <p>
              Grabmux has no server, no account and no telemetry. Your settings, queue and history
              stay on your {device}. <TextLink href="/privacy">What it contacts, and why</TextLink>
            </p>
          </Row>
        </Rows>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto grid max-w-[1120px] gap-x-12 gap-y-8 px-5 py-16 lg:grid-cols-2 lg:py-20">
          <div>
            <h2 className={TITLE}>Free, and open to read</h2>
            <p className="mt-4 max-w-[54ch]">
              Grabmux is free software under the GNU General Public License. Anyone can{' '}
              <TextLink href={PROJECT}>read its source code</TextLink>, check what it does and
              change it.
            </p>
            <p className="mt-4 max-w-[54ch]">
              We test it with a list of real videos and publish what comes out, good or bad.{' '}
              <TextLink href="/reliability">See the test results</TextLink>
            </p>
          </div>
          <div className="space-y-6 lg:pt-2">
            <PermissionRule />
            <DownloadButtons />
          </div>
        </div>
      </section>
    </Page>
  )
}
