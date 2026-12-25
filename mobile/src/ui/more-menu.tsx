import { createContext, use, useState, type ComponentProps, type ReactNode } from 'react'
import { Button } from './button'
import { Sheet, SheetTitle } from './sheet'

const CloseMenu = createContext<() => void>(() => undefined)

interface MoreMenuProps {
  /** What the entries are about. Each row has this button, so a screen reader says it too. */
  title: string
  children: ReactNode
}

/** What is seldom needed, one touch further. */
export function MoreMenu({ title, children }: MoreMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const close = () => setIsOpen(false)
  return (
    <>
      <Button
        isSmall
        accessibilityLabel={`More: ${title}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen(true)}
      >
        More
      </Button>
      {isOpen && (
        <Sheet label={`More: ${title}`} onClose={close}>
          <SheetTitle title={title}>
            <Button isSmall onPress={close}>
              Close
            </Button>
          </SheetTitle>
          <CloseMenu value={close}>{children}</CloseMenu>
        </Sheet>
      )}
    </>
  )
}

/** Does something and closes the menu. */
export function MenuButton({ onPress, ...props }: ComponentProps<typeof Button>) {
  const close = use(CloseMenu)
  return (
    <Button
      onPress={(event) => {
        close()
        onPress?.(event)
      }}
      {...props}
    />
  )
}
