import type { ReactNode } from 'react'
import { LinesFromAbove } from '@/components/joining-lines'
import { outage } from '@/lib/outage'

/** A page of text: one heading, a first paragraph and the rest. */
export function TextPage(props: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="relative mx-auto max-w-[1180px] px-5 pt-12 pb-24 md:pt-20">
      {/* Beside the title, down to the first row. */}
      <LinesFromAbove
        className={`absolute right-5 h-[250px] max-lg:hidden ${outage ? 'top-0' : '-top-[72px]'}`}
      />
      <h1 className="relative max-w-[18ch] title-page lg:max-w-[14ch]">{props.title}</h1>
      {props.intro && (
        <div className="mt-5 max-w-[56ch] text-[20px] leading-normal text-muted-foreground">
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
      <Heading className="text-[21px] leading-snug font-bold tracking-[-0.01em]">{name}</Heading>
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
    <p className="max-w-[60ch] rounded-lg bg-muted px-5 py-4 text-[16px]">
      <strong className="block font-semibold">
        Download only videos you own or have permission to save.
      </strong>
      <span className="text-muted-foreground">
        YouTube&apos;s terms generally prohibit downloading without permission, and copyright still
        applies.
      </span>
    </p>
  )
}

const BUTTON = 'inline-block rounded-md px-6 py-4 text-[18px] leading-tight font-semibold'
const YELLOW = 'bg-primary text-primary-foreground hover:bg-primary-hover'
const YELLOW_ON_TOUCH = 'pointer-coarse:bg-primary pointer-coarse:text-primary-foreground'

interface MainButtonProps {
  href: string
  /** With two apps, the yellow one is for the kind of device that the reader uses. */
  system?: 'Windows' | 'Android'
  isOnGrey?: boolean
  children: ReactNode
}

/** One yellow button for the main action of a page. */
export function MainButton({ href, system, isOnGrey, children }: MainButtonProps) {
  const plain = isOnGrey ? 'bg-background hover:bg-muted-hover' : 'bg-muted hover:bg-muted-hover'
  const plainOnTouch = isOnGrey ? 'pointer-coarse:bg-background' : 'pointer-coarse:bg-muted'
  const look = {
    Windows: `${YELLOW} ${plainOnTouch} pointer-coarse:text-foreground`,
    Android: `${plain} ${YELLOW_ON_TOUCH}`,
  }
  return (
    <a href={href} className={`${BUTTON} ${system ? look[system] : YELLOW}`}>
      {children}
    </a>
  )
}

/** What has to be copied exactly. A long line can be moved with the keyboard too. */
export function Copied({ children, isLong }: { children: string; isLong?: boolean }) {
  const look = 'rounded-lg bg-muted px-5 py-4 font-mono text-[15px]'
  return isLong ? (
    <p className={`${look} break-all`}>{children}</p>
  ) : (
    <pre tabIndex={0} className={`${look} overflow-x-auto`}>
      <code>{children}</code>
    </pre>
  )
}
