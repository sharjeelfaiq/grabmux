import type { ReactNode } from 'react'

const TITLES = {
  normal: 'mb-4 font-display text-[26px] leading-tight font-semibold',
  big: 'mt-1 mb-3 max-w-[18ch] font-display text-[30px] leading-[1.08] font-semibold md:mt-5 md:text-[42px]',
  /** For a page whose content says enough. */
  hidden: 'sr-only',
}

interface PageLayoutProps {
  title: string
  titleStyle?: keyof typeof TITLES
  /** Above the title. */
  before?: ReactNode
  children: ReactNode
  /** Stays in view while the page scrolls. */
  footer?: ReactNode
}

export function PageLayout(props: PageLayoutProps) {
  const { title, titleStyle = 'normal', before, children, footer } = props
  return (
    <>
      <main className="min-h-0 flex-1 overflow-auto px-4 py-3 md:px-8 md:py-5">
        {before}
        <h1 className={TITLES[titleStyle]}>{title}</h1>
        {children}
      </main>
      {footer && (
        <footer className="shrink-0 border-t border-border px-4 py-2.5 md:px-8 md:py-3.5">
          {footer}
        </footer>
      )}
    </>
  )
}
