import type { ReactNode } from 'react'
import { formatBytes } from '@app/common/format-bytes'
import type { AppFile } from '@/lib/releases'
import { dayText } from '@/lib/site'

interface AppOfferProps {
  app: AppFile
  button: string
  needs: string
  name: string
  id?: string
  /** What happens after the download, with the way to the steps. */
  children: ReactNode
}

/** One of the two apps, with its file. Both stand on the same yellow. */
export function AppOffer({ app, button, needs, name, id, children }: AppOfferProps) {
  return (
    <section id={id}>
      <h2>{name}</h2>
      <p>{needs}</p>
      <a href={app.url} className="on-yellow">
        {button}
      </a>
      <p className="small">
        Version {app.version}, {formatBytes(app.bytes)}, published on{' '}
        <time dateTime={app.publishedAt}>{dayText(app.publishedAt)}</time>.
      </p>
      <p className="small">{children}</p>
    </section>
  )
}
