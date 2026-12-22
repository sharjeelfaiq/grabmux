import { useEffect, useState } from 'react'
import type { About, LicenceName } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows } from '@/components/rows'
import { Button } from '@/components/ui/button'

export function AboutPage() {
  const [about, setAbout] = useState<About | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  useEffect(() => void window.grabmux.getAbout().then(setAbout), [])
  const read = async (name: LicenceName) => setProblem(await window.grabmux.openLicence({ name }))

  return (
    <PageLayout title="About">
      {problem && (
        <p role="alert" className="pb-4 text-destructive">
          {problem}
        </p>
      )}
      <Rows>
        <Row name={APP_NAME}>
          {about && <p>Version {about.version}</p>}
          <p>Free software under the GNU General Public License, version 3 or later.</p>
          <div className="pt-2">
            <Button onClick={() => void read('grabmux')}>Read the licence</Button>
          </div>
        </Row>
        <Row name="Included programs">
          <ul className="space-y-3">
            {about?.programs.map(({ name, title, version, licence }) => (
              <li key={name}>
                <p>
                  {title} <span className="tabular-nums">{version}</span>
                </p>
                <p className="text-muted-foreground">{licence}</p>
                <button
                  type="button"
                  className="underline hover:text-muted-foreground"
                  onClick={() => void read(name)}
                >
                  Read the {title} licence
                </button>
              </li>
            ))}
          </ul>
          <p className="pt-2">
            The source code of yt-dlp and FFmpeg is published with each Grabmux release.
          </p>
        </Row>
        <Row name="Other software">
          <p>Grabmux is built with Electron, which contains Chromium, and with npm packages.</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Button onClick={() => void read('packages')}>Read the package notices</Button>
            <Button onClick={() => void read('chromium')}>Read the Chromium notices</Button>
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
