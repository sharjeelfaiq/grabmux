import { MainButton, Row, Rows, Steps, TextLink } from '@/components/parts'
import { formatBytes } from '@app/format-bytes'
import type { AppFile } from '@/lib/releases'
import { dayText, FEEDBACK_PAGE } from '@/lib/site'

/** Everything about getting the Android app. Shown once its first version is published. */
export function AndroidDownload({ app }: { app: AppFile }) {
  return (
    <section id="android" className="mt-20">
      <h2 className="font-display text-[32px] leading-[1.1] font-semibold md:text-[42px]">
        For Android
      </h2>
      <p className="mt-4 max-w-[62ch] text-[19px] text-muted-foreground">
        Free, for 64-bit phones and tablets with Android 10 or newer.
      </p>
      <div className="mt-7 mb-14">
        <MainButton href={app.url} system="Android">
          Download Grabmux {app.version} for Android
        </MainButton>
        <p className="mt-3 text-[15px] text-muted-foreground">
          {formatBytes(app.bytes)}, published on{' '}
          <time dateTime={app.publishedAt}>{dayText(app.publishedAt)}</time>. The file comes
          straight from GitHub.
        </p>
      </div>
      <Rows>
        <Row level={3} name="It is new">
          <p>
            It was tested on virtual phones with test videos,{' '}
            <strong className="font-semibold">but on only one real phone so far</strong>. Some
            things may not work on yours. Please{' '}
            <TextLink href={FEEDBACK_PAGE}>say what happened</TextLink>.
          </p>
        </Row>
        <Row level={3} id="android-install" name="Install it">
          <Steps>
            <li>Open this page on your phone and download the app.</li>
            <li>
              Open the file. The first time, Android asks whether your browser may install apps.
              Allow it and go back.
            </li>
            <li>Choose “Install”.</li>
          </Steps>
          <p>
            Android or Google Play Protect may warn you, because the app does not come from the Play
            Store. You can take the permission away from your browser again afterwards.
          </p>
        </Row>
        <Row level={3} id="android-check" name="Check the file">
          <p>
            This is the SHA-256 checksum of the published file. A file manager or a checksum app can
            show the one of yours. If it is different, delete the file and do not open it.
          </p>
          <p className="rounded-md border border-border bg-muted px-4 py-3 font-mono text-[15px] break-all">
            {app.sha256}
          </p>
        </Row>
        <Row level={3} id="android-updates" name="Updates">
          <p>
            Grabmux looks for a new version when it starts and tells you about it. It downloads one
            only when you say so, and Android asks you before it installs it.
          </p>
        </Row>
        <Row level={3} id="android-remove" name="Remove it">
          <p>
            Remove it like any other app. Its settings, history, logs and a saved YouTube sign-in
            are deleted with it. The videos you saved are kept.
          </p>
        </Row>
      </Rows>
    </section>
  )
}
