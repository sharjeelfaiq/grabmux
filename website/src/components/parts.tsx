import type { ReactNode } from 'react'

/** A page of text: one heading, a first paragraph and the rest. */
export function TextPage(props: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="wide pt-12 pb-24 md:pt-20">
      <h1 className="max-w-[18ch] title-page">{props.title}</h1>
      {props.intro && (
        <div className="mt-5 text-[1.25rem] leading-normal text-muted-foreground">
          {props.intro}
        </div>
      )}
      <div className="mt-10 md:mt-14">{props.children}</div>
    </div>
  )
}

/** The rows of the app's settings: a name on the left and what it means on the right. */
export function Rows({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border border-t border-border">{children}</div>
}

interface RowProps {
  name: string
  id?: string
  /** The level of the heading below the one of the page. */
  level?: 2 | 3
  /** The name stands above the text, for half of the page. */
  isNarrow?: boolean
  children: ReactNode
}

export function Row({ name, id, level = 2, isNarrow, children }: RowProps) {
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <section
      id={id}
      className={`grid gap-x-10 gap-y-2 py-7 ${isNarrow ? '' : 'md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] md:py-9'}`}
    >
      <Heading className="text-[1.3125rem] leading-snug font-bold tracking-[-0.01em]">
        {name}
      </Heading>
      <div className="max-w-[66ch] min-w-0 space-y-3">{children}</div>
    </section>
  )
}

export function Bullets({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">{children}</ul>
}

/** The numbered lists of the docs have the same distance, see docs.css. */
export function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="list-decimal space-y-3.5 pl-6 marker:font-semibold marker:tabular-nums">
      {children}
    </ol>
  )
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="text-link">
      {children}
    </a>
  )
}

/** Good to know, on a quiet ground. A problem looks different, see known-problem.tsx. */
export const Tip = ({ title, children }: { title: string; children: ReactNode }) => (
  <p className="tip">
    <strong>{title}</strong> <span>{children}</span>
  </p>
)

/** Stands near every download button. */
export const PermissionRule = () => (
  <Tip title="Download only videos you own or have permission to save.">
    YouTube&apos;s terms generally prohibit downloading without permission, and copyright still
    applies.
  </Tip>
)

interface MainButtonProps {
  href: string
  /** Beside the main action, in grey. */
  isSecond?: boolean
  children: ReactNode
}

/** Yellow, for the main action. The two apps are the same action, so both buttons look the same. */
export function MainButton({ href, isSecond, children }: MainButtonProps) {
  return (
    <a href={href} className={isSecond ? 'main-button is-second' : 'main-button'}>
      {children}
    </a>
  )
}

/** What has to be copied exactly. A long line can be moved with the keyboard too, and has all the room. */
export function Copied({ children, isLong }: { children: string; isLong?: boolean }) {
  const look = 'rounded-lg bg-muted px-5 py-4 font-mono text-[0.9375rem]'
  return isLong ? (
    <p className={`${look} max-w-none break-all`}>{children}</p>
  ) : (
    <pre tabIndex={0} className={`${look} overflow-x-auto`}>
      <code>{children}</code>
    </pre>
  )
}
