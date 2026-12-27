import { AndroidDownload } from '@/components/android-download'
import { AppOffer } from '@/components/app-offer'
import { Page } from '@/components/page'
import {
  Bullets,
  Copied,
  PermissionRule,
  Row,
  Rows,
  Steps,
  TextLink,
  TextPage,
} from '@/components/parts'
import { ALL_VERSIONS, android, newest, pageMetadata, PROJECT } from '@/lib/site'

const PAGE = {
  path: '/download',
  title: android
    ? 'Download Grabmux for Windows 11 and Android'
    : 'Download Grabmux for Windows 11',
  description: `Get Grabmux ${newest.version} for 64-bit Windows 11, free. Why Windows warns about the installer, how to check the file, and how to remove Grabmux again.`,
}
export const metadata = pageMetadata(PAGE)

const command = `Get-FileHash .\\${newest.name}`

export default function DownloadPage() {
  return (
    <Page {...PAGE}>
      <TextPage
        title="Download Grabmux"
        intro={
          <p>
            Grabmux is free. The {android ? 'files come' : 'file comes'} from GitHub, where the
            source code is too.
            {!android && ' For PCs with 64-bit Windows 11. It has not been tested on Windows 10.'}
          </p>
        }
      >
        <div className={`grid gap-5 ${android ? 'md:grid-cols-2' : ''}`}>
          <AppOffer
            app={newest}
            name={android ? 'For your PC' : undefined}
            needs="For 64-bit Windows 11. It has not been tested on Windows 10."
            button={`Download Grabmux ${newest.version}`}
          />
          {android && (
            <AppOffer
              id="android"
              app={android}
              name="For your phone"
              needs="For 64-bit phones and tablets with Android 10 or newer."
              button={`Download Grabmux ${android.version} for Android`}
            />
          )}
        </div>
        <div className="mt-5 mb-14 grid items-start gap-5 md:grid-cols-2">
          <PermissionRule />
          <p className="max-w-[60ch] py-1 text-[16px] text-muted-foreground">
            YouTube sometimes asks for proof that you are not a bot. Grabmux cannot prevent this,
            and on some connections it stops every video.{' '}
            <TextLink href="/help/bot-check">What you can do then</TextLink>
          </p>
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
                Yes{android && ', on Windows and on Android'}. There is no paid version and no test
                period, and no function costs extra.
              </p>
            </Row>
          </Rows>
        </div>

        {android && <h2 className="mb-8 title-part">On Windows</h2>}
        <Rows>
          <Row level={android ? 3 : 2} id="warning" name="Why does Windows warn me?">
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
              is on, Windows may block the installer completely. Then Grabmux cannot be installed on
              that PC for now. Please do not turn off any protection for it.
            </p>
          </Row>

          <Row level={android ? 3 : 2} id="check" name="How do I check the file?">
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

          <Row level={android ? 3 : 2} id="install" name="What is installed">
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
          </Row>

          <Row level={android ? 3 : 2} id="updates" name="Updates">
            <p>
              Grabmux looks for a new version when it starts and tells you about it. It downloads
              and installs one only when you say so. The same goes for its download engine.
            </p>
          </Row>

          <Row level={android ? 3 : 2} id="remove" name="Remove it">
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

          <Row level={android ? 3 : 2} id="other" name="Other versions and source code">
            <p>
              <TextLink href="/releases">See what is new in each version</TextLink>, get{' '}
              <TextLink href={ALL_VERSIONS}>every published version on GitHub</TextLink>, or{' '}
              <TextLink href={PROJECT}>read the source code</TextLink>.
            </p>
          </Row>
        </Rows>
        {android && <AndroidDownload app={android} />}
      </TextPage>
    </Page>
  )
}
