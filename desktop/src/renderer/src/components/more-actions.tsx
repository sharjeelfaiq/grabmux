import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface MoreActionsProps {
  /** For screen readers, because each row has this button. */
  title: string
  children: ReactNode
}

/** What is seldom needed in a row. It appears beside the button that opens it. */
export function MoreActions({ title, children }: MoreActionsProps) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <Button
        variant="link"
        aria-expanded={isOpen}
        aria-label={`${isOpen ? 'Less' : 'More'}: ${title}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? 'Less' : 'More'}
      </Button>
      {isOpen && children}
    </>
  )
}
