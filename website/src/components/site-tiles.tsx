import { SITES } from '@app/facts/sites/sites'
import { shownSites } from '@/lib/site'

/** The names of all sites. Each leads to what works there. */
export function SiteTiles() {
  return (
    <nav aria-label="Sites" className="flex flex-wrap gap-2">
      {shownSites.map((site) => (
        <a
          key={site}
          href={`/sites#${site}`}
          className="rounded-md bg-muted px-4 py-2.5 text-[16px] font-semibold hover:bg-muted-hover"
        >
          {SITES[site]}
        </a>
      ))}
    </nav>
  )
}
