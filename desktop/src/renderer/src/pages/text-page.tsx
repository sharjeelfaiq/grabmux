import type { ReactNode } from 'react'
import { useAppStore } from '@shared/ui/app/app-store'
import { PANE } from '@/ui/rows/block'
import { IconButton } from '@/ui/icon'
import { keepLine } from '@/ui/page'

interface TextPageProps {
  title: string
  /** Where the way back leads. */
  above?: 'settings' | 'home'
  children: ReactNode
}

/** A page below Settings, in a width that is easy to read. */
export function TextPage({ title, above = 'settings', children }: TextPageProps) {
  const openPage = useAppStore((state) => state.openPage)
  return (
    <main
      ref={keepLine}
      className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable] px-4 pt-3 pb-8 md:px-7"
    >
      <div className="mx-auto max-w-180">
        <div className="mb-3 -ml-2 flex items-center gap-1">
          <IconButton
            autoFocus
            name="back"
            label={above === 'home' ? 'Back' : 'Back to Settings'}
            onClick={() => openPage(above)}
          />
          <h1 className="text-2xl font-bold">{title}</h1>
        </div>
        <div className={PANE}>{children}</div>
      </div>
    </main>
  )
}
