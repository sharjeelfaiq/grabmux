import { useEffect, useState, type ReactNode } from 'react'
import { APP_NAME } from '@shared/app-info'
import { SITE_NAMES } from '@shared/facts/sites/sites'
import { Row, Rows } from '@/ui/rows'
import { TextPage } from './text-page'
import { LineButton } from '@/ui/line-button'
import { createAbout } from '@shared/ui/app/about'

export function AboutPage() {
  const [useAbout] = useState(createAbout)
  const { about, problem, load, read, openWebsite } = useAbout()
  useEffect(() => void load(), [load])

  return (
    <TextPage title="About and licences">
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
          <div className="-mx-3">
            {about?.programs.map(({ name, title, version, licence }) => (
              <LineButton
                key={name}
                name={`${title} ${version}`}
                value={licence}
                aria-label={`Read the ${title} licence: ${version}, ${licence}`}
                onClick={() => void read(name)}
              />
            ))}
          </div>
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
          <p>
            Grabmux is not made, approved or sponsored by the sites that it works with ({SITE_NAMES}
            ) or by the companies behind them.
          </p>
        </Row>
      </Rows>
    </TextPage>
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
