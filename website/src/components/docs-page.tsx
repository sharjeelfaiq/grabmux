import type { ReactNode } from 'react'
import { Mark } from '@/components/guide-parts'
import { Page } from '@/components/page'
import { TextLink } from '@/components/parts'
import { besides, menu, placeOf } from '@/content/guides'
import { placeName } from '@/lib/place-name'
import type { PageFacts } from '@/lib/site'
import '@/app/docs.css'

export { placeName }

/** The magnifying glass before the search. */
const Glass = () => (
  <svg viewBox="0 0 20 20" aria-hidden="true" className="glass">
    <circle cx="8.5" cy="8.5" r="5.5" />
    <path d="m12.5 12.5 5 5" />
  </svg>
)

/**
 * All guides, and the search in them. On a phone it is behind one line and opens over the page, and on
 * a small tablet at its left. The browser does that by itself, so it works without a script. The search
 * needs one, and is hidden until it is there. On the first page of the docs the line is about the search.
 */
function SideBar({ path }: { path: string }) {
  const place = placeOf(path)
  const isFirst = path === '/docs'
  return (
    <nav className="side" aria-label="Guides">
      <button
        type="button"
        className={isFirst ? 'unfold to-find' : 'unfold'}
        popoverTarget="all-guides"
      >
        {isFirst && <Glass />}
        <span>
          {isFirst ? (
            'Find a guide'
          ) : place ? (
            <>
              <span className="soft">{place.group}:</span> {place.name}
            </>
          ) : (
            'All guides'
          )}
        </span>
      </button>
      {/* Firefox would stop at the list itself with Tab, because it scrolls. */}
      <div className="menu" id="all-guides" popover="auto" tabIndex={-1}>
        <div className="menu-top">
          <div className="find" hidden>
            <label className="sr-only" htmlFor="find-guide">
              Find a guide
            </label>
            <Glass />
            <input id="find-guide" type="search" autoComplete="off" placeholder="Find a guide" />
            <kbd aria-hidden="true">/</kbd>
          </div>
          <button
            type="button"
            className="fold-up"
            popoverTarget="all-guides"
            popoverTargetAction="hide"
          >
            Close
          </button>
        </div>
        {menu.map(({ group, name, entries }) => (
          <div key={group} className="group">
            <p id={`group-${group}`}>{name}</p>
            <ul aria-labelledby={`group-${group}`}>
              {entries.map((entry) => (
                <li key={entry.path}>
                  <a
                    href={entry.path}
                    aria-current={
                      entry.path === path
                        ? 'page'
                        : entry.path === '/docs/messages' &&
                            path.startsWith('/help/') &&
                            path !== '/help/bot-check'
                          ? 'true'
                          : undefined
                    }
                    data-words={entry.words}
                  >
                    {entry.name}
                    <Mark of={entry.needs} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="none" role="status" />
      </div>
    </nav>
  )
}

interface DocsPageProps extends PageFacts {
  changed?: string | undefined
  written?: string
  /** The headings of the page, for "On this page". */
  headings?: string[]
  children: ReactNode
}

/** Every page of the docs: the side bar, the text, and what is before and after it. */
export function DocsPage({ headings = [], children, ...page }: DocsPageProps) {
  const { before, next } = besides(page.path)
  return (
    <Page {...page} kind="docs" side={<SideBar path={page.path} />}>
      <div className="docs-main">
        <div className="docs-text">
          {children}
          {(before ?? next) && (
            <nav className="turn" aria-label="The guides beside this one">
              {before && (
                <a href={before.path}>
                  <small>Before</small>
                  {before.name}
                </a>
              )}
              {next && (
                <a href={next.path} className="next">
                  <small>Next</small>
                  {next.name}
                </a>
              )}
            </nav>
          )}
        </div>
        {headings.length > 1 && (
          // A long list scrolls by itself, where Firefox would stop with Tab.
          <nav className="toc" aria-label="On this page" tabIndex={-1}>
            <p>On this page</p>
            {headings.map((heading) => (
              <a key={heading} href={`#${placeName(heading)}`}>
                {heading}
              </a>
            ))}
          </nav>
        )}
      </div>
    </Page>
  )
}

/** Two or three pages that help next. */
export const SeeAlso = ({ pages }: { pages: { path: string; name: string }[] }) => (
  <>
    <h2 id="see-also">See also</h2>
    <ul className="links">
      {pages.map(({ path, name }) => (
        <li key={path}>
          <TextLink href={path}>{name}</TextLink>
        </li>
      ))}
    </ul>
  </>
)
