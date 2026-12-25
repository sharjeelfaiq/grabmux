import { AndroidDownload } from '@/components/android-download'
import { Page } from '@/components/page'
import {
  MainButton,
  PermissionRule,
  Row,
  Rows,
  Steps,
  TextLink,
  TextPage,
} from '@/components/parts'
import { formatBytes } from '@app/format-bytes'
import { ALL_VERSIONS, android, dayText, newest, pageMetadata, PROJECT } from '@/lib/site'

export const metadata = pageMetadata({
  path: '/download',
  title: android
    ? 'Download Grabmux for Windows 11 and Android'
    : 'Download Grabmux for Windows 11',
  description: `Get Grabmux ${newest.version} for 64-bit Windows 11, free. Why Windows warns about the installer, how to check the file, and how to remove Grabmux again.`,
})

const command = `Get-FileHash .\\${newest.name}`

export default function DownloadPage() {
  return (
    <Page path="/download">
      <TextPage
        title="Download Grabmux"
        intro={
          <>
            <p>Free, for PCs with 64-bit Windows 11. It has not been tested on Windows 10.</p>
            {android && (
              <p className="mt-2">
                Do you want it on your phone?{' '}
                <TextLink href="#android">Get the Android app</TextLink>.
              </p>
            )}
          </>
        }
      >
        <div className="mb-14 grid gap-x-12 gap-y-7 md:grid-cols-2 md:items-center">
          <div>
            <MainButton href={newest.url} system={android ? 'Windows' : undefined}>
              Download Grabmux {newest.version}
            </MainButton>
            <p className="mt-3 text-[15px] text-muted-foreground">
              {formatBytes(newest.bytes)}, published on{' '}
              <time dateTime={newest.publishedAt}>{dayText(newest.publishedAt)}</time>. The file
              comes straight from GitHub.
            </p>
          </div>
          <PermissionRule />
        </div>

        <Rows>
          <Row id="warning" name="Windows will warn you">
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
              If Smart App Control is on, Windows may block the installer completely. Then Grabmux
              cannot be installed on that PC for now. Please do not turn off any protection for it.
            </p>
          </Row>

          <Row id="check" name="Check the file">
            <p>
              This shows whether your file is the one that was published. Open PowerShell in the
              folder with the download and run:
            </p>
            <pre
              tabIndex={0}
              className="overflow-x-auto rounded-md border border-border bg-muted px-4 py-3 text-[15px]"
            >
              <code>{command}</code>
            </pre>
            <p>The result under “Hash” must be the same as this, in small or capital letters:</p>
            <p className="rounded-md border border-border bg-muted px-4 py-3 font-mono text-[15px] break-all">
              {newest.sha256}
            </p>
            <p>If it is different, delete the file and do not open it.</p>
          </Row>

          <Row id="install" name="What is installed">
            <p>
              Grabmux and the programs it uses: yt-dlp, Deno and FFmpeg. It is installed for your
              Windows user only and needs no administrator. You find it in the Start menu.
            </p>
            <p>No other software is added.</p>
          </Row>

          <Row id="updates" name="Updates">
            <p>
              Grabmux looks for a new version when it starts and tells you about it. It downloads
              and installs one only when you say so. The same goes for its download engine.
            </p>
          </Row>

          <Row id="remove" name="Remove it">
            <Steps>
              <li>Open the Windows settings, then “Apps” and “Installed apps”.</li>
              <li>Find Grabmux, open its menu and choose “Uninstall”.</li>
              <li>
                Choose whether the settings, the history, the logs and a saved YouTube sign-in are
                deleted too.
              </li>
            </Steps>
            <p>The videos you saved are kept either way.</p>
          </Row>

          <Row id="other" name="Other versions and source code">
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
