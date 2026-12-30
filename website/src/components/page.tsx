import type { ReactNode } from 'react'
import { reportWords } from '@app/facts/problems/reports'
import { KnownProblem } from '@/components/known-problem'
import { Logo } from '@/components/logo'
import { outage } from '@/lib/outage'
import { factsOfPage } from '@/lib/schema'
import {
  APP_NAME,
  FEEDBACK_PAGE,
  MAKER,
  PROJECT,
  REPORT_PAGE,
  SECURITY_PAGE,
  type PageFacts,
} from '@/lib/site'

const PAGES = [
  { path: '/docs', name: 'Docs' },
  { path: '/releases', name: 'Release notes' },
  { path: '/download', name: 'Download' },
]
/** The lists in the footer. */
const LISTS = [
  {
    id: 'grabmux-links',
    title: APP_NAME,
    links: [
      { path: '/about', name: 'About' },
      { path: '/releases', name: 'Release notes' },
      { path: '/sites', name: 'Sites' },
      { path: '/reliability', name: 'Test results' },
      { path: PROJECT, name: 'Source code on GitHub' },
    ],
  },
  {
    id: 'help-links',
    title: 'Help',
    links: [
      { path: '/docs', name: 'Docs' },
      ...(REPORT_PAGE ? [{ path: REPORT_PAGE, name: reportWords.report, isForm: true }] : []),
      { path: FEEDBACK_PAGE, name: reportWords.github },
      { path: SECURITY_PAGE, name: 'Report a security problem' },
    ],
  },
  {
    // The script for counting visits adds "Cookie choice" here.
    id: 'legal-links',
    title: 'Legal',
    links: [
      { path: '/privacy', name: 'Privacy' },
      { path: '/terms', name: 'Terms' },
      { path: '/licences', name: 'Licences' },
    ],
  },
]

interface PageProps extends Partial<PageFacts> {
  path: string
  /** The days that the page itself names for its text. */
  written?: string | undefined
  changed?: string | undefined
  /** From one kind to another, a yellow line crosses the screen. See app.css. */
  kind?: 'home' | 'docs' | 'text'
  /** Beside the content. */
  side?: ReactNode
  children: ReactNode
}

/** Every page: the header, the content and the footer. Search engines read it if it has a title. */
export function Page({
  path,
  title,
  description,
  heading,
  written,
  changed,
  kind = 'text',
  side,
  children,
}: PageProps) {
  /** Every guide keeps Docs marked. */
  const current = (page: string) =>
    path === page ? 'page' : page === '/docs' && kind === 'docs' ? 'true' : undefined
  const content = (
    <main id="content" tabIndex={-1} className="outline-none">
      {children}
    </main>
  )
  return (
    <>
      {title && description && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(
              factsOfPage({
                path,
                title,
                description,
                ...(heading && { heading }),
                ...(written && { written }),
                ...(changed && { changed }),
              }),
            ).replace(/</g, '\\u003c'),
          }}
        />
      )}
      {outage && <KnownProblem outage={outage} />}
      <a
        href="#content"
        className="absolute top-2 left-2 z-10 -translate-y-20 rounded-md bg-foreground px-4 py-2 text-background focus:translate-y-0"
      >
        Skip to the content
      </a>
      <header className="top">
        <a href="/" aria-current={path === '/' ? 'page' : undefined} className="brand">
          <Logo className="size-9" />
          {APP_NAME}
        </a>
        <nav aria-label="Main">
          {PAGES.map(({ path: page, name }) => (
            <a key={page} href={page} aria-current={current(page)} className={`to${page.slice(1)}`}>
              {name}
            </a>
          ))}
        </nav>
      </header>
      <i aria-hidden="true" className={`turn-line turn-line-${kind}`} />
      <div className={`turn-page turn-page-${kind}`}>
        {side ? (
          <div className="docs">
            {side}
            {content}
          </div>
        ) : (
          content
        )}
        <Footer current={current} />
      </div>
    </>
  )
}

function Footer({ current }: { current: (page: string) => 'page' | 'true' | undefined }) {
  return (
    <footer className="foot">
      <div className="wide pt-12 pb-10">
        <Logo className="mb-5 size-8" />
        <div className="lists">
          {LISTS.map(({ id, title, links }) => (
            <div key={id}>
              <p id={`${id}-title`}>{title}</p>
              <ul id={id} aria-labelledby={`${id}-title`}>
                {links.map(({ path: page, name, ...link }) => (
                  <li key={page}>
                    <a
                      href={page}
                      aria-current={current(page)}
                      data-form={'isForm' in link ? '' : undefined}
                      className="text-link"
                    >
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-(--line) text-muted-foreground">
          Grabmux is an independent project. It is not made, approved or sponsored by YouTube or
          Google. The videos in the pictures are by NASA, which does not endorse Grabmux.
        </p>
        <p className="mt-1 text-muted-foreground">
          Made by{' '}
          <a href="/about" className="text-foreground text-link">
            {MAKER.name}
          </a>
        </p>
      </div>
    </footer>
  )
}
