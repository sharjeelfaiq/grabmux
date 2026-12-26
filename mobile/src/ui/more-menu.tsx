import { createContext, use, useState, type ComponentProps, type ReactNode } from 'react'
import { View } from 'react-native'
import { Button } from './button'
import { IconButton } from './icon'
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
      <IconButton
        name="more"
        size={22}
        label={`More: ${title}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen(true)}
      />
      {isOpen && (
        <Sheet label={`More: ${title}`} onClose={close}>
          <SheetTitle title={title}>
            <CloseIcon onPress={close} />
          </SheetTitle>
          <CloseMenu value={close}>
            <View style={{ marginHorizontal: -8 }}>{children}</View>
          </CloseMenu>
        </Sheet>
      )}
    </>
  )
}

export const CloseIcon = ({ onPress }: { onPress: () => void }) => (
  <IconButton name="close" label="Close" onPress={onPress} style={{ marginRight: -12 }} />
)

/** Something to read in the menu, between or below its entries. */
export const MenuNote = ({ children }: { children: ReactNode }) => (
  <View style={{ paddingHorizontal: 8, paddingVertical: 8, gap: 4 }}>{children}</View>
)

interface MenuButtonProps extends Omit<ComponentProps<typeof Button>, 'variant'> {
  /** The menu stays open, for what is often pressed several times. */
  staysOpen?: boolean
}

/** Does something and closes the menu. */
export function MenuButton({ onPress, staysOpen, ...props }: MenuButtonProps) {
  const close = use(CloseMenu)
  return (
    <Button
      variant="row"
      onPress={(event) => {
        if (!staysOpen) close()
        onPress?.(event)
      }}
      {...props}
    />
  )
}
