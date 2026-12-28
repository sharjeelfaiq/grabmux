import { AppPicture, PhonePicture } from '@/components/app-picture'
import { DownloadButtons } from '@/components/download-buttons'
import { DownloadCount } from '@/components/download-count'
import { LinesFromAbove, LinesInto } from '@/components/joining-lines'
import { OpenField } from '@/components/open-field'
import { PermissionRule } from '@/components/parts'
import { formatBytes } from '@app/common/format-bytes'
import { outage } from '@/lib/outage'
import {
  android,
  hasMoreSites,
  hasSites,
  isPcAhead,
  newest,
  SENTENCE,
  shownSites,
  systems,
} from '@/lib/site'

const PC_ALT = hasSites
  ? 'Grabmux on a PC while it downloads a video by NASA. It shows 42 percent, the speed and the time left. Beside it are the videos that come next.'
  : 'Grabmux on a PC while it downloads a video by NASA. It shows 42 percent, the speed and the time left, and two lines for video and audio that join into one.'
/** The lines begin at the edge of the page, behind the menu, unless a notice is in between. */
const FROM_EDGE = outage ? 'top-0' : '-top-[72px]'

/** The first screen: what Grabmux does, the files, and both apps at work. */
export function Hero() {
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 lg:pb-24">
      <div className={android ? 'relative lg:pr-[360px]' : 'relative lg:pr-[300px]'}>
        <div className="pt-12 pb-12 md:pt-16 lg:pt-20 lg:pb-14">
          <h1 className="title-page">
            {hasSites && android
              ? 'Save public videos on your PC and on your phone'
              : `Save your YouTube videos and Shorts to your ${android ? 'PC or phone' : 'PC'}`}
          </h1>
          <p className="mt-6 max-w-[50ch] text-[20px] leading-normal text-muted-foreground">
            {SENTENCE} Paste a link, choose the quality, and get one file in up to the best quality
            that{' '}
            {hasMoreSites
              ? `the site offers. ${isPcAhead ? 'On a PC it' : 'It'} knows YouTube, TikTok, Facebook, Instagram and ${shownSites.length - 4} more${isPcAhead ? ', on a phone these four for now' : ''}.`
              : 'YouTube offers for the video.'}
          </p>
          <div className="mt-8">
            <DownloadButtons />
          </div>
          <Versions />
          <DownloadCount />
        </div>
        {/* They run into the picture of the phone. Without one, they end beside the text. */}
        <LinesInto
          className={`absolute max-lg:hidden ${FROM_EDGE} ${android ? 'right-[65px] bottom-[112px]' : 'right-0 bottom-0'}`}
        />
      </div>
      <LinesFromAbove className="mx-auto -mb-px block h-[150px] md:h-[200px] lg:hidden" />
      <div className="rounded-xl bg-primary p-4 sm:p-8">
        <div
          className={`grid items-end gap-x-9 gap-y-8 ${android ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)]' : ''}`}
        >
          <AppPicture screen="downloading" isFirst alt={PC_ALT} />
          {android && (
            <div className="mx-auto w-[72%] max-w-[300px] lg:-mt-[150px] lg:w-full">
              <PhonePicture
                screen="downloading"
                isFirst
                alt="Grabmux on a phone while it downloads the same video. It shows 63 percent."
              />
            </div>
          )}
        </div>
      </div>
      <div
        className={`mt-10 grid items-start gap-x-14 gap-y-8 ${hasSites ? 'lg:grid-cols-2' : ''}`}
      >
        {hasSites && <OpenField systems={systems} />}
        <PermissionRule />
      </div>
    </div>
  )
}

function Versions() {
  return (
    <p className="mt-4 max-w-[60ch] text-[15px] text-muted-foreground">
      {android ? (
        <>
          Windows: version {newest.version}, {formatBytes(newest.bytes)}, for 64-bit Windows 11.
          Android: version {android.version}, {formatBytes(android.bytes)}, for Android 10 or newer.
          No account needed. There is no version for iPhones or Macs.
        </>
      ) : (
        <>
          Version {newest.version}, {formatBytes(newest.bytes)}, no account needed. It runs on PCs
          with 64-bit Windows 11, not on phones or Macs. Windows 10 has not been tested.
        </>
      )}
    </p>
  )
}
