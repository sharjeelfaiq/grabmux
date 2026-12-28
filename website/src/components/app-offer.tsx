import { MainButton } from '@/components/parts'
import { formatBytes } from '@app/common/format-bytes'
import type { AppFile } from '@/lib/releases'
import { dayText } from '@/lib/site'

interface AppOfferProps {
  app: AppFile
  button: string
  needs: string
  /** Only when there are several apps to choose from. */
  name?: string
  id?: string
}

/** One of the two apps, with its file. Both get the same place. */
export function AppOffer({ app, button, needs, name, id }: AppOfferProps) {
  return (
    <section id={id} className="flex flex-col items-start rounded-xl bg-muted p-6 sm:p-8">
      {name && <h2 className="text-[30px] leading-tight font-bold tracking-[-0.02em]">{name}</h2>}
      <p className={`mb-7 max-w-[40ch] ${name ? 'mt-2' : ''}`}>{needs}</p>
      <div className="mt-auto">
        <MainButton href={app.url}>{button}</MainButton>
        <p className="mt-4 text-[15px] text-muted-foreground">
          {formatBytes(app.bytes)}, published on{' '}
          <time dateTime={app.publishedAt}>{dayText(app.publishedAt)}</time>.
        </p>
      </div>
    </section>
  )
}
