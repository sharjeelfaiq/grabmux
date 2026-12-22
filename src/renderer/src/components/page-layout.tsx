import type { ReactNode } from 'react'

interface PageLayoutProps {
  title: string
  children: ReactNode
  /** Stays in view while the page scrolls. */
  footer?: ReactNode
}

export function PageLayout({ title, children, footer }: PageLayoutProps) {
  return (
    <>
      <main className="min-h-0 flex-1 overflow-auto px-5 py-4 md:px-8 md:py-6">
        <h1 className="sr-only">{title}</h1>
        {children}
      </main>
      {footer && (
        <footer className="flex shrink-0 items-center gap-4 border-t border-border bg-card px-5 py-4 md:px-8">
          {footer}
        </footer>
      )}
    </>
  )
}
