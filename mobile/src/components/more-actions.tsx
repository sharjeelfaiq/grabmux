import { useState, type ReactNode } from 'react'
import { Button } from '../ui/button'

interface MoreActionsProps {
  /** For screen readers, because each row has this button. */
  title: string
  children: ReactNode
}

/** What is seldom needed in a row. It appears beside the button that opens it. */
export function MoreActions({ title, children }: MoreActionsProps) {
  const [isOpen, setIsOpen] = useState(false)
  const name = isOpen ? 'Less' : 'More'
  return (
    <>
      <Button
        variant="link"
        accessibilityState={{ expanded: isOpen }}
        accessibilityLabel={`${name}: ${title}`}
        onPress={() => setIsOpen(!isOpen)}
      >
        {name}
      </Button>
      {isOpen && children}
    </>
  )
}
