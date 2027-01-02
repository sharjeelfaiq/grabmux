import { Copied, Row, Rows, Steps, TextLink } from '@/components/parts'
import { Planned } from '@/components/planned'
import { TellUs } from '@/components/tell-us'
import type { AppFile } from '@/lib/releases'
import { has } from '@/lib/site'

/** What to know about the Android app. Shown once its first version is published. */
export function AndroidDownload({ app }: { app: AppFile }) {
  return (
    <section className="mt-20">
      <h2 className="mb-8 title-part">On Android</h2>
      <Rows>
        <Row level={3} name="It is new">
          <p>
            It was tested on virtual phones with test videos,{' '}
            <strong className="font-semibold">but on only one real phone so far</strong>. Some
            things may not work on yours. <TellUs verb="Tell us" />
          </p>
        </Row>
        <Row level={3} id="android-install" name="Install it">
          <Steps>
            <li data-on-pc>Open this page on your phone and download the app.</li>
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
          {has('android8') && (
            <p>
              On Android 8 and 9, Android also asks whether Grabmux may write to your storage, when
              you save the first file.{' '}
              <TextLink href="/docs/install-on-android">More about it</TextLink>
              <Planned of="android8" />
            </p>
          )}
        </Row>
        <Row level={3} id="android-check" name="Check the file">
          <p>
            This is the SHA-256 checksum of the published file. A file manager or a checksum app can
            show the one of yours. If it is different, delete the file and do not open it.
          </p>
          <Copied isLong>{app.sha256}</Copied>
        </Row>
        <Row level={3} id="android-updates" name="Updates">
          <p>
            Grabmux looks for a new version when it starts and tells you about it. It downloads one
            only when you say so, and Android asks you before it installs it.
            {has('keepWorking') &&
              ' Its download engine is renewed when you say so, or by itself if you switch that on.'}
          </p>
        </Row>
        <Row level={3} id="android-remove" name="Remove it">
          <p>
            Remove it like any other app. Its settings, history, logs and saved sign-ins are deleted
            with it. The videos you saved are kept.
          </p>
        </Row>
      </Rows>
    </section>
  )
}
