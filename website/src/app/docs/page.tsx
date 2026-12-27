import { GuidePage, factsOfGuide } from '@/components/guide-page'
import { menu, OLD_PLACES, pathOf } from '@/content/guides'
import { START } from '@/content/guides/start'
import { pageMetadata } from '@/lib/site'

const quickStart = START[0]!
export const metadata = pageMetadata(factsOfGuide(quickStart))

/** The names that places on the page Help had, for each page that explains it now. */
const oldPlaces = Object.entries(OLD_PLACES).map(([place, id]) => ({ place, path: pathOf(id) }))
const placesOf = (path: string) => oldPlaces.filter((old) => old.path === path)

/** The quick start, and below it every guide. The page Help led here, so its places are here too. */
export default function DocsHome() {
  return (
    <GuidePage guide={quickStart}>
      {placesOf('/docs').map(({ place }) => (
        <span key={place} id={place} />
      ))}
      <h2 id="all">All guides</h2>
      <div className="all-guides">
        {menu.map(({ group, name, entries }) => (
          <section key={group}>
            <h3>{name}</h3>
            <ul>
              {entries
                .filter(({ path }) => path !== '/docs')
                .map((entry) => {
                  const [first, ...others] = placesOf(entry.path)
                  return (
                    <li key={entry.path} id={first?.place}>
                      {others.map(({ place }) => (
                        <span key={place} id={place} />
                      ))}
                      <a href={entry.path}>{entry.name}</a>
                    </li>
                  )
                })}
            </ul>
          </section>
        ))}
      </div>
    </GuidePage>
  )
}
