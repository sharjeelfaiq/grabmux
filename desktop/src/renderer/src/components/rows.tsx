import type { ReactNode } from 'react'
import { IconButton } from '@/components/ui/icon'
import { useAppStore } from '@shared/ui/app-store'

/** A list of facts, one below the other. */
export const Rows = ({ children }: { children: ReactNode }) => (
  <div className="divide-y divide-border">{children}</div>
)

export const Row = ({ name, children }: { name: string; children: ReactNode }) => (
  <section aria-label={name} className="space-y-1 py-4 wrap-anywhere">
    <h2 className="font-semibold">{name}</h2>
    {children}
  </section>
)

/** A page below Settings, in a width that is easy to read. */
export function TextPage({ title, children }: { title: string; children: ReactNode }) {
  const openPage = useAppStore((state) => state.openPage)
  return (
    <main className="min-h-0 flex-1 overflow-auto px-4 pt-3 pb-8 md:px-7">
      <div className="max-w-180">
        <div className="mb-3 -ml-2 flex items-center gap-1">
          <IconButton
            autoFocus
            name="back"
            label="Back to Settings"
            onClick={() => openPage('settings')}
          />
          <h1 className="text-[26px] leading-tight font-bold">{title}</h1>
        </div>
        {children}
      </div>
    </main>
  )
}
