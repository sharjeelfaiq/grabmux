import { Fragment } from 'react'

/** A text where every second part is what was searched for. */
export const Marked = ({ parts }: { parts: readonly string[] }) =>
  parts.map((part, index) => (
    <Fragment key={index}>
      {index % 2 ? <mark className="bg-muted font-bold text-foreground">{part}</mark> : part}
    </Fragment>
  ))
