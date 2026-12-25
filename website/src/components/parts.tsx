import type { ReactNode } from 'react'

/** A page of text: one heading, a first paragraph and the rest. */
export function TextPage(props: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[1120px] px-5 pt-12 pb-20 md:pt-16">
      <h1 className="max-w-[22ch] font-display text-[38px] leading-[1.08] font-semibold md:text-[52px]">
        {props.title}
      </h1>
      {props.intro && (
        <div className="mt-4 max-w-[62ch] text-[19px] text-muted-foreground">{props.intro}</div>
      )}
      <div className="mt-10 md:mt-12">{props.children}</div>
    </div>
  )
}

/** The rows of the app's settings: a name on the left and what it means on the right. */
export function Rows({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border border-y border-border">{children}</div>
}

interface RowProps {
  name: string
  id?: string
  /** The level of the heading below the one of the page. */
  level?: 2 | 3
  children: ReactNode
}

export function Row({ name, id, level = 2, children }: RowProps) {
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <section
      id={id}
      className="grid gap-x-10 gap-y-2 py-6 md:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] md:py-7"
    >
      <Heading className="text-[19px] leading-snug font-semibold">{name}</Heading>
      <div className="max-w-[66ch] min-w-0 space-y-3">{children}</div>
    </section>
  )
}

export function Bullets({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">{children}</ul>
}

export function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="list-decimal space-y-1.5 pl-6 marker:font-semibold marker:tabular-nums">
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

/** Stands near every download button. */
export function PermissionRule() {
  return (
    <p className="max-w-[56ch] border-l-4 border-signal pl-4">
      <strong className="font-semibold">
        Download only videos you own or have permission to save.
      </strong>{' '}
      YouTube&apos;s terms generally prohibit downloading without permission, and copyright still
      applies.
    </p>
  )
}

const BUTTON = 'inline-block rounded-md border-2 px-6 py-3 text-[18px] leading-tight font-semibold'
const YELLOW = 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover'
const PLAIN = 'border-foreground hover:bg-muted'
const YELLOW_ON_TOUCH =
  'pointer-coarse:border-primary pointer-coarse:bg-primary pointer-coarse:text-primary-foreground'
const PLAIN_ON_TOUCH =
  'pointer-coarse:border-foreground pointer-coarse:bg-transparent pointer-coarse:text-foreground'

interface MainButtonProps {
  href: string
  /** With two apps, the yellow one is for the kind of device that the reader uses. */
  system?: 'Windows' | 'Android'
  children: ReactNode
}

/** One yellow button for the main action of a page. */
export function MainButton({ href, system, children }: MainButtonProps) {
  const look = { Windows: `${YELLOW} ${PLAIN_ON_TOUCH}`, Android: `${PLAIN} ${YELLOW_ON_TOUCH}` }
  return (
    <a href={href} className={`${BUTTON} ${system ? look[system] : YELLOW}`}>
      {children}
    </a>
  )
}
