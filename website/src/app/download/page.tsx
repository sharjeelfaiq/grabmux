import { AndroidDownload } from '@/components/android-download'
import { AppOffer } from '@/components/app-offer'
import { Page } from '@/components/page'
import { Planned } from '@/components/planned'
import {
  Bullets,
  Copied,
  PermissionRule,
  Row,
  Rows,
  Steps,
  TextLink,
  TextPage,
  Tip,
} from '@/components/parts'
import {
  ALL_VERSIONS,
  android,
  has,
  newest,
  OLDEST_ANDROID,
  pageMetadata,
  PROJECT,
} from '@/lib/site'

const PAGE = {
  path: '/download',
  title: 'Download Grabmux for Windows 11 and Android',
  description: `Get Grabmux ${newest.version} for 64-bit Windows 11, free. Why Windows warns about the installer, how to check the file, and how to remove Grabmux again.`,
}
export const metadata = pageMetadata(PAGE)

const command = `Get-FileHash .\\${newest.name}`

export default function DownloadPage() {
  return (
    <Page {...PAGE}>
      <TextPage
        title="Download Grabmux"
        intro={<p>Grabmux is free. The files come from GitHub, where the source code is too.</p>}
      >
        <div className="offers">
          <AppOffer
            app={newest}
            name="For your PC"
            needs={
              has('windows10')
                ? 'For 64-bit Windows 11, or Windows 10 in its last version, 22H2.'
                : 'For 64-bit Windows 11. It has not been tested on Windows 10.'
            }
            button="Download for Windows 11"
            steps="warning"
          >
            Windows will warn you. <a href="#warning">See what to do</a>
          </AppOffer>
          <AppOffer
            id="android"
            app={android}
            name="For your phone"
            needs={`For 64-bit phones and tablets with Android ${OLDEST_ANDROID} or newer.`}
            button="Download for Android"
            steps="android-install"
          >
            Android asks before it installs. <a href="#android-install">See the steps</a>
          </AppOffer>
        </div>
        <div className="mt-5 mb-14 grid items-start gap-5 md:grid-cols-2">
          <PermissionRule />
          <Tip title="YouTube sometimes asks for proof that you are not a bot.">
            Grabmux cannot prevent this, and on some connections it stops every video.{' '}
            <TextLink href="/help/bot-check">What you can do then</TextLink>
          </Tip>
        </div>

        <div className="mb-14">
          <Rows>
            <Row id="safe" name="Is Grabmux safe?">
              <p>
                You can check it yourself. The source code is open, and this page has a checksum for
                each file, so you can see that yours is the published one. Grabmux has no
                advertising, no account and no telemetry, and installs no other software.{' '}
                <TextLink href="/privacy">What it contacts, and why</TextLink>
              </p>
              <p>No independent company has checked it, and the installer is not signed.</p>
            </Row>
            <Row id="free" name="Is it really free?">
              <p>
                {
                  'Yes, on Windows and on Android. There is no paid version and no test period, and no function costs extra.'
                }
              </p>
            </Row>
            <Row id="space" name="How much free space does it need?">
              <p>
                {has('joinWhileSaving')
                  ? 'Most videos need little more than their own size, because picture and sound are joined while they arrive. A live stream needs about twice its size for a while.'
                  : 'A video needs about twice its size for a while, because its picture and its sound are saved first and then joined. After that, only the finished file stays.'}{' '}
                <TextLink href="/docs/free-space">More about free space</TextLink>
                <Planned of="joinWhileSaving" />
              </p>
            </Row>
          </Rows>
        </div>

        <h2 className="mb-8 title-part">On Windows</h2>
        <Rows>
          <Row level={3} id="warning" name="Why does Windows warn me?">
            <p>
              The installer is not signed, so Windows does not know who made it. That is why you see
              “Windows protected your PC”. Your browser may warn you as well.
            </p>
            <p>If you got the file from this page and want to go on:</p>
            <Steps>
              <li>Check the file as described below.</li>
              <li>Open it. In the blue message, choose “More info”.</li>
              <li>Choose “Run anyway”.</li>
            </Steps>
            <p>
              If{' '}
              <TextLink href="https://support.microsoft.com/en-us/topic/what-is-smart-app-control-285ea03d-fa88-4d56-882e-6698afdb7003">
                Smart App Control
              </TextLink>{' '}
              is on, Windows may block the installer completely.{' '}
              {has('store')
                ? 'Then take the version from the Microsoft Store.'
                : 'Then Grabmux cannot be installed on that PC for now.'}{' '}
              Please do not turn off any protection for it.
            </p>
          </Row>

          {(has('store') || has('winget') || has('windows10')) && (
            <Row level={3} id="other-ways" name="Other ways to install it">
              <Bullets>
                {has('store') && (
                  <li>
                    From the <TextLink href="/docs/microsoft-store">Microsoft Store</TextLink>,
                    where Windows does not warn you.
                    <Planned of="store" />
                  </li>
                )}
                {has('winget') && (
                  <li>
                    With <TextLink href="/docs/install-with-winget">one winget command</TextLink>.
                    winget is a part of Windows that installs programs.
                    <Planned of="winget" />
                  </li>
                )}
                {has('windows10') && (
                  <li>
                    On Windows 10, in the same way as on Windows 11.{' '}
                    <TextLink href="/docs/install-on-windows">See the steps</TextLink>
                    <Planned of="windows10" />
                  </li>
                )}
              </Bullets>
            </Row>
          )}

          <Row level={3} id="check" name="How do I check the file?">
            <p>
              Compare its checksum. A checksum is a long number worked out from a file, and any
              change in the file gives another one. So it shows whether yours is the file that was
              published. Open PowerShell in the folder with the download and run:
            </p>
            <Copied>{command}</Copied>
            <p>The result under “Hash” must be the same as this, in small or capital letters:</p>
            <Copied isLong>{newest.sha256}</Copied>
            <p>If it is different, delete the file and do not open it.</p>
          </Row>

          <Row level={3} id="install" name="What is installed">
            <p>
              Grabmux and the programs it uses:{' '}
              <TextLink href="/licences">yt-dlp, Deno and FFmpeg</TextLink>. It is installed for
              your Windows user only and needs no administrator. You find it in the Start menu. No
              other software is added.
            </p>
            <Bullets>
              <li>
                yt-dlp is a free program by other people that finds and downloads the streams of a
                video.
              </li>
              <li>Deno is a program that runs the scripts yt-dlp needs for YouTube.</li>
              <li>
                FFmpeg is a free set of programs by other people for picture and sound. It joins the
                two and checks the file.
              </li>
            </Bullets>
            {has('terminal') && (
              <p>
                The installer also asks whether you want to use Grabmux in a terminal. No is chosen
                first, and most people do not need it.{' '}
                <TextLink href="/docs/save-from-a-terminal">What the command does</TextLink>
              </p>
            )}
          </Row>

          <Row level={3} id="updates" name="Updates">
            <p>
              Grabmux looks for a new version when it starts and tells you about it. It downloads
              and installs one only when you say so.{' '}
              {has('keepWorking')
                ? 'Its download engine is renewed when you say so, or by itself if you switch that on.'
                : 'The same goes for its download engine.'}{' '}
              <TextLink href="/docs/keep-it-up-to-date">More about updates</TextLink>
            </p>
          </Row>

          <Row level={3} id="remove" name="Remove it">
            <Steps>
              <li>Open the Windows settings, then “Apps” and “Installed apps”.</li>
              <li>Find Grabmux, open its menu and choose “Uninstall”.</li>
              <li>
                Choose whether the settings, the history, the logs and saved sign-ins are deleted
                too.
              </li>
            </Steps>
            <p>The videos you saved are kept either way.</p>
          </Row>

          <Row level={3} id="other" name="Other versions and source code">
            <p>
              <TextLink href="/releases">See what is new in each version</TextLink>, get{' '}
              <TextLink href={ALL_VERSIONS}>every published version on GitHub</TextLink>, or{' '}
              <TextLink href={PROJECT}>read the source code</TextLink>.
            </p>
          </Row>
        </Rows>
        <AndroidDownload app={android} />
      </TextPage>
    </Page>
  )
}
