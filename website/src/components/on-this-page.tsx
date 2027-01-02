import { placeName, type Place } from '@/lib/place-name'

/** With fewer headings, a page is short enough without the list. */
const FEWEST = 4

interface OnThisPageProps {
  places: Place[]
  /** A wide window shows the same list at the side, see DocsPage. */
  isAtSide?: boolean
}

/** What is on a long page, as one closed line below its title. The browser opens it without a script. */
export function OnThisPage({ places, isAtSide }: OnThisPageProps) {
  if (places.length < FEWEST) return null
  return (
    <details
      className={`on-this-page group my-5 border-y border-border text-[1rem] leading-normal text-foreground ${isAtSide ? 'min-[1200px]:hidden' : ''}`}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-3 pr-1.5 font-semibold underline-offset-4 hover:underline hover:after:border-foreground after:-mt-1 after:size-2.5 after:flex-none after:rotate-45 after:border-r-2 after:border-b-2 after:border-muted-foreground group-open:after:mt-1.5 group-open:after:rotate-225 [&::-webkit-details-marker]:hidden">
        On this page
      </summary>
      <nav aria-label="On this page">
        <ul className="mt-0 list-none gap-x-10 pb-3 pl-0 sm:columns-2">
          {places.map(({ id, name }) => (
            <li key={id} className="mt-0 break-inside-avoid">
              <a
                href={`#${id}`}
                className="block py-3 text-muted-foreground no-underline hover:text-foreground sm:py-2"
              >
                {name}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  )
}

/** A heading that "On this page" leads to. */
export const Heading = ({ children }: { children: string }) => (
  <h2 id={placeName(children)}>{children}</h2>
)
