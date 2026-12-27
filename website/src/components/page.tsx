import type { ReactNode } from 'react'
import { reportWords } from '@app/reports'
import { KnownProblem } from '@/components/known-problem'
import { Logo } from '@/components/logo'
import { outage } from '@/lib/outage'
import { factsOfPage } from '@/lib/schema'
import { APP_NAME, FEEDBACK_PAGE, MAKER, PROJECT, REPORT_PAGE, type PageFacts } from '@/lib/site'

const PAGES = [
  { path: '/docs', name: 'Docs' },
  { path: '/releases', name: 'Release notes' },
  { path: '/download', name: 'Download' },
]
const MORE = [
  { path: '/about', name: 'About' },
  { path: '/releases', name: 'Release notes' },
  { path: '/sites', name: 'Sites' },
  { path: '/reliability', name: 'Test results' },
  { path: '/privacy', name: 'Privacy' },
  { path: '/terms', name: 'Terms' },
  { path: '/licences', name: 'Licences' },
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
        {outage && <KnownProblem outage={outage} />}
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
      <footer className="bg-muted">
        <div className="mx-auto max-w-[1180px] px-5 py-12 text-[15px]">
          <p className="mb-6 flex items-center gap-3 text-[19px] font-bold tracking-[-0.02em]">
            <Logo className="size-8" />
            {APP_NAME}
          </p>
          <ul className="flex flex-wrap gap-x-7 gap-y-1">
            {MORE.map(({ path: page, name }) => (
              <li key={page}>
                <a href={page} aria-current={current(page)} className="inline-block py-1 text-link">
                  {name}
                </a>
              </li>
            ))}
            <li>
              <a href={PROJECT} className="inline-block py-1 text-link">
                Source code on GitHub
              </a>
            </li>
            {REPORT_PAGE && (
              <li>
                <a href={REPORT_PAGE} className="inline-block py-1 text-link">
                  {reportWords.report}
                </a>
              </li>
            )}
            <li>
              <a href={FEEDBACK_PAGE} className="inline-block py-1 text-link">
                {reportWords.github}
              </a>
            </li>
          </ul>
          <p className="mt-5 max-w-[68ch] text-muted-foreground">
            Grabmux is an independent project. It is not made, approved or sponsored by YouTube or
            Google. The videos in the pictures are by NASA, which does not endorse Grabmux.
          </p>
          <p className="mt-3 text-muted-foreground">
            Made by{' '}
            <a href="/about" className="inline-block py-1 text-foreground text-link">
              {MAKER.name}
            </a>
          </p>
        </div>
      </footer>
  )
}
