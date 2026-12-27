import { wayTo } from '@/lib/way'

/** Leads back to the pages above this one. The heading below it names the page itself. */
export function Way({ path }: { path: string }) {
  return (
    <nav aria-label="Where you are">
      <ol className="-mx-1 flex flex-wrap items-center text-muted-foreground">
        {wayTo(path).map(({ name, path: above }, index) => (
          <li key={above} className="flex items-center">
            {index > 0 && (
              <span aria-hidden="true" className="px-1">
                /
              </span>
            )}
            <a href={above} className="inline-block px-1 py-1 text-foreground text-link">
              {name}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}
