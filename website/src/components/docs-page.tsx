import type { ReactNode } from 'react'
import { Page } from '@/components/page'
import { TextLink } from '@/components/parts'
import { besides, menu, placeOf } from '@/content/guides'
import type { PageFacts } from '@/lib/site'
import '@/app/docs.css'

/** The name of a heading in the address, such as #check-the-file. */
export const placeName = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/**
 * All guides, and the search in them. On a phone it is behind one line and opens over the page. The
 * browser does that by itself, so it works without a script. The search needs one, and is hidden
 * until it is there.
 */
function SideBar({ path }: { path: string }) {
  const place = placeOf(path)
  return (
    <nav className="side" aria-label="Guides">
      <button type="button" className="unfold" popoverTarget="all-guides">
        <span>
          {place ? (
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
        <button
          type="button"
          className="fold-up"
          popoverTarget="all-guides"
          popoverTargetAction="hide"
        >
          Close
        </button>
        <div className="find" hidden>
          <label className="sr-only" htmlFor="find-guide">
            Find a guide
          </label>
          <input id="find-guide" type="search" autoComplete="off" placeholder="Find a guide" />
          <kbd aria-hidden="true">/</kbd>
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
          <nav className="toc" aria-label="On this page">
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
    <ul>
      {pages.map(({ path, name }) => (
        <li key={path}>
          <TextLink href={path}>{name}</TextLink>
        </li>
      ))}
    </ul>
  </>
)
