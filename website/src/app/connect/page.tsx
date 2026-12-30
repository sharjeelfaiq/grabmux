import { Page } from '@/components/page'
import { TextLink, TextPage } from '@/components/parts'
import { has, pageMetadata } from '@/lib/site'

const DOWNLOAD = '/download#android'

export const metadata = {
  ...pageMetadata({
    path: '/connect',
    title: 'Connect with a PC - Grabmux',
    description:
      'Opens Grabmux on this phone with the code that a PC shows. The code stays on this phone, and nothing is sent to this website.',
  }),
  // It means nothing without a code.
  robots: { index: false },
}

/** The camera of a phone opens it. Where Grabmux is installed, Android goes to the app instead. */
export default function ConnectPage() {
  return (
    <Page path="/connect">
      <TextPage
        title="Connect this phone with your PC"
        intro={<p>The code stays on this phone. This page sends it to nobody.</p>}
      >
        <p className="tip on-a-pc mb-6">
          <strong>This page belongs on your phone.</strong>{' '}
          <span>
            On a PC, open Grabmux and let the camera of your phone read the code it shows.
          </span>
        </p>
        <div data-without-code>
          <p>
            There is no code in this address. Open it by pointing the camera of your phone at the
            code that Grabmux shows on your PC{has('sendToPhone') && ' or on another phone'}.
          </p>
        </div>
        <div data-with-code hidden>
          <a href={DOWNLOAD} data-connect className="main-button">
            Open in Grabmux
          </a>
        </div>
        <p className="mt-6">
          Nothing opens? Then Grabmux is missing on this phone, or it is an older version.{' '}
          <TextLink href={DOWNLOAD}>See Grabmux for Android</TextLink>.
        </p>
        <script type="module" src="/connect.js" async />
      </TextPage>
    </Page>
  )
}
