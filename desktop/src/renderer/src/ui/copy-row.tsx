import { useState } from 'react'
import { Row } from './rows/line'
import { Button } from './button'

interface CopyRowProps {
  name: string
  note: string
  text: string
  copy: () => Promise<unknown>
}

/** A line that belongs into another program, with a button that copies it. */
export function CopyRow({ name, note, text, copy }: CopyRowProps) {
  const [isCopied, setIsCopied] = useState(false)
  return (
    <Row
      name={name}
      note={note}
      control={
        <span className="flex items-center gap-3">
          <span role="status" className="text-sm text-muted-foreground">
            {isCopied && 'Copied'}
          </span>
          <Button
            aria-label={`Copy for ${name}`}
            onClick={() => void copy().then(() => setIsCopied(true))}
          >
            Copy
          </Button>
        </span>
      }
    >
      <pre
        aria-label={`For ${name}`}
        tabIndex={0}
        className="overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm select-text"
      >
        {text}
      </pre>
    </Row>
  )
}
