import { useState } from 'react'
import { moveNext } from './motion'

/** For what a button opens on the page itself. What lies below gives way softly. */
export function useUnfolded(): [boolean, (isOpen: boolean) => void] {
  const [isOpen, setIsOpen] = useState(false)
  const change = (isOpen: boolean) => {
    moveNext()
    setIsOpen(isOpen)
  }
  return [isOpen, change]
}
