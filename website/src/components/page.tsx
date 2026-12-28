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
  { path: '/download', name: 'Download' },
  { path: '/help', name: 'Help' },
  { path: '/releases', name: 'Release notes' },
]
const MORE = [
  { path: '/sites', name: 'Sites' },
  { path: '/reliability', name: 'Test results' },
  { path: '/privacy', name: 'Privacy' },
  { path: '/terms', name: 'Terms' },
  { path: '/licences', name: 'Licences' },
]

interface PageProps extends Partial<PageFacts> {
  path: string
  /** The day that the page itself names as its last change. */
  changed?: string
  children: ReactNode
}

/** Every page: the header, the content and the footer. Search engines read it if it has a title. */
export function Page({ path, title, description, heading, changed, children }: PageProps) {
  /** Pages below Help keep Help marked. */
  const current = (page: string) =>
    path === page ? 'page' : path.startsWith(`${page}/`) ? 'true' : undefined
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
      <header className="relative">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-9 gap-y-1 px-5 py-4">
          <a
            href="/"
            aria-current={path === '/' ? 'page' : undefined}
            className="flex items-center gap-3 rounded-md text-[22px] font-bold tracking-[-0.02em]"
          >
            <Logo className="size-9" />
            {APP_NAME}
          </a>
          <nav aria-label="Main" className="-mx-3 flex gap-1">
            {PAGES.map(({ path: page, name }) => (
              <a
                key={page}
                href={page}
                aria-current={current(page)}
                className="rounded-md px-3 py-2 text-[16px] font-semibold hover:bg-muted aria-[current]:bg-foreground aria-[current]:text-background"
              >
                {name}
              </a>
            ))}
          </nav>
        </div>
      </header>
      {outage && <KnownProblem outage={outage} />}
      <main id="content" tabIndex={-1} className="outline-none">
        {children}
      </main>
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
            <li>
              <a href={SECURITY_PAGE} className="inline-block py-1 text-link">
                Report a security problem
              </a>
            </li>
          </ul>
          <p className="mt-5 max-w-[68ch] text-muted-foreground">
            Grabmux is an independent project. It is not made, approved or sponsored by YouTube or
            Google. The videos in the pictures are by NASA, which does not endorse Grabmux.
          </p>
          <p className="mt-3 text-muted-foreground">
            Made by{' '}
            <a href={MAKER.address} className="inline-block py-1 text-foreground text-link">
              {MAKER.name}
            </a>
          </p>
        </div>
      </footer>
    </>
  )
}
