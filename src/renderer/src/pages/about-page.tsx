import { useEffect, useState, type ReactNode } from 'react'
import type { About, LicenceName } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows, WithAction } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store/app-store'

export function AboutPage() {
  const openPage = useAppStore((state) => state.openPage)
  const [about, setAbout] = useState<About | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  useEffect(() => void window.grabmux.getAbout().then(setAbout), [])
  const read = async (name: LicenceName) => setProblem(await window.grabmux.openLicence({ name }))
  const openWebsite = async () => setProblem(await window.grabmux.openWebsite({ page: 'home' }))

  return (
    <PageLayout
      title="About and licences"
      before={
        <Button
          variant="link"
          autoFocus
          className="mb-1 -ml-2"
          onClick={() => openPage('settings')}
        >
          Back to Settings
        </Button>
      }
    >
      {problem && (
        <p role="alert" className="pb-4 text-destructive">
          {problem}
        </p>
      )}
      <Rows>
        <Row name={APP_NAME}>
          <p>Free software under the GNU General Public License, version 3 or later.</p>
          <div className="flex flex-wrap gap-x-4">
            <ReadLink onClick={() => void read('grabmux')}>Read the licence</ReadLink>
            <ReadLink onClick={() => void openWebsite()}>Open the website</ReadLink>
          </div>
        </Row>
        <Row name="Included programs">
          <ul className="space-y-3">
            {about?.programs.map(({ name, title, version, licence }) => (
              <li key={name}>
                <WithAction
                  action={
                    <ReadLink onClick={() => void read(name)}>Read the {title} licence</ReadLink>
                  }
                >
                  <p>
                    {title} <span className="tabular-nums">{version}</span>
                  </p>
                  <p className="text-muted-foreground">{licence}</p>
                </WithAction>
              </li>
            ))}
          </ul>
          <p className="pt-2">
            The source code of yt-dlp and FFmpeg is published with each Grabmux release.
          </p>
        </Row>
        <Row name="Other software">
          <p>Grabmux is built with Electron, which contains Chromium, and with npm packages.</p>
          <div className="flex flex-wrap gap-x-4">
            <ReadLink onClick={() => void read('packages')}>Read the package notices</ReadLink>
            <ReadLink onClick={() => void read('chromium')}>Read the Chromium notices</ReadLink>
          </div>
        </Row>
        <Row name="Permission">
          <p>Download only videos you own or have permission to save.</p>
        </Row>
        <Row name="Independence">
          <p>Grabmux is not made, approved or sponsored by YouTube or Google.</p>
        </Row>
      </Rows>
    </PageLayout>
  )
}

function ReadLink(props: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className="py-0.5 underline underline-offset-3 hover:text-muted-foreground"
      {...props}
    />
  )
}
