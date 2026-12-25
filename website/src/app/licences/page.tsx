import engines from '../../../../desktop/engines.json'
import mobile from '../../../../mobile/engines.json'
import { LegalPage } from '@/components/legal-page'
import { Row, TextLink } from '@/components/parts'
import { android, newest, pageMetadata, PROJECT } from '@/lib/site'

export const metadata = pageMetadata({
  path: '/licences',
  title: 'Licences - Grabmux',
  description:
    'Grabmux is free software under the GPL. The licences and sources of yt-dlp, Deno, FFmpeg and the typefaces of this website.',
})

export default function LicencesPage() {
  return (
    <LegalPage
      path="/licences"
      title="Licences"
      intro="Grabmux is free software, and it builds on the work of other free projects."
    >
      <Row name="Grabmux">
        <p>
          Copyright (C) 2026 Sharjeel Faiq. Free software under the GNU General Public License,
          version 3 or, at your option, any later version. It comes without warranty.
        </p>
        <p>
          <TextLink href={`${PROJECT}/blob/main/LICENSE`}>Read the licence</TextLink> or{' '}
          <TextLink href={PROJECT}>get the source code</TextLink>, which also includes this website.
        </p>
      </Row>
      <Row name="yt-dlp">
        <p>
          Finds and downloads the streams of a video. Its Windows program as a whole is under the
          GNU General Public License, version 3 or later.
        </p>
        <p>
          <TextLink href={engines['yt-dlp'].homepage}>yt-dlp&apos;s project</TextLink>
        </p>
      </Row>
      <Row name="Deno">
        <p>Runs the scripts that yt-dlp needs. It is under the MIT licence.</p>
        <p>
          <TextLink href={engines.deno.homepage}>Deno&apos;s website</TextLink>
        </p>
      </Row>
      {android && (
        <Row name="Python and QuickJS">
          <p>
            They come only with the Android app. Python runs yt-dlp and is under the Python Software
            Foundation licence. QuickJS does there what Deno does on Windows, and is under the MIT
            licence.
          </p>
          <p>
            <TextLink href={mobile.python.homepage}>Python&apos;s website</TextLink>,{' '}
            <TextLink href={mobile.quickjs.homepage}>QuickJS&apos;s website</TextLink>
          </p>
        </Row>
      )}
      <Row name="FFmpeg">
        <p>
          Joins picture and sound, and checks the file. Grabmux comes with a build under the GNU
          Lesser General Public License, version 3 or later.
          {android && ' The build in the Android app is under version 2.1 or later.'}
        </p>
        <p>
          <TextLink href={engines.ffmpeg.homepage}>FFmpeg&apos;s website</TextLink>
        </p>
      </Row>
      <Row name="Source files and licence texts">
        <p>
          The exact source of yt-dlp and FFmpeg and all licence texts are published with each
          version, <TextLink href={newest.page}>also with version {newest.version}</TextLink>
          {android && (
            <>
              {' '}
              and <TextLink href={android.page}>with {android.version} for Android</TextLink>
            </>
          )}
          . The app shows the texts under “About and licences”.
        </p>
      </Row>
      <Row name="Typefaces of this website">
        <p>
          Selawik by Microsoft and DINish by the DINish Project Authors, both under the SIL Open
          Font License 1.1: <TextLink href="/Selawik-licence.txt">licence of Selawik</TextLink>,{' '}
          <TextLink href="/DINish-licence.txt">licence of DINish</TextLink>.
        </p>
      </Row>
      <Row name="Pictures">
        <p>
          The pictures show the real app with sample data and videos by NASA. NASA does not endorse
          Grabmux.
        </p>
      </Row>
    </LegalPage>
  )
}
