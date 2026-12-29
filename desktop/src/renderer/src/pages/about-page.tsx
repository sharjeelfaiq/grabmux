import { useEffect, useState, type ReactNode } from 'react'
import { APP_NAME } from '@shared/app-info'
import { SITE_NAMES } from '@shared/facts/sites/sites'
import { Facts } from '@/ui/rows'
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
        <p role="alert" className="px-4 text-destructive">
          {problem}
        </p>
      )}
      <Facts name={APP_NAME}>
        <p>Free software under the GNU General Public License, version 3 or later.</p>
        <div className="flex flex-wrap gap-x-4">
          <ReadLink onClick={() => void read('grabmux')}>Read the licence</ReadLink>
          <ReadLink onClick={() => void openWebsite()}>Open the website</ReadLink>
        </div>
      </Facts>
      <Facts
        name="Included programs"
        lines={about?.programs.map(({ name, title, version, licence }) => (
          <LineButton
            key={name}
            name={`${title} ${version}`}
            value={licence}
            isOutside
            aria-label={`Read the ${title} licence: ${version}, ${licence}`}
            onClick={() => void read(name)}
          />
        ))}
      >
        <p>The source code of yt-dlp and FFmpeg is published with each Grabmux release.</p>
      </Facts>
      <Facts name="Other software">
        <p>Grabmux is built with Electron, which contains Chromium, and with npm packages.</p>
        <div className="flex flex-wrap gap-x-4">
          <ReadLink onClick={() => void read('packages')}>Read the package notices</ReadLink>
          <ReadLink onClick={() => void read('chromium')}>Read the Chromium notices</ReadLink>
        </div>
      </Facts>
      <Facts name="Permission">
        <p>Download only videos you own or have permission to save.</p>
      </Facts>
      <Facts name="Independence">
        <p>
          Grabmux is not made, approved or sponsored by the sites that it works with ({SITE_NAMES})
          or by the companies behind them.
        </p>
      </Facts>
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
