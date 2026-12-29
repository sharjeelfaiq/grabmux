import type { ReactNode } from 'react'

/** In the middle of a page with nothing on it: one sentence that says what will be here, and the button that helps. */
export const Empty = ({ text, children }: { text: string; children?: ReactNode }) => (
  <div className="mx-auto flex max-w-[46ch] flex-col items-center gap-4 py-16 text-center short:py-6">
    <p>{text}</p>
    {children && <div className="flex flex-wrap justify-center gap-2">{children}</div>}
  </div>
)
