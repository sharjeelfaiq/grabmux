import {
  Children,
  createContext,
  use,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { ScrollView, View, type HostInstance, type PressableProps } from 'react-native'
import { FADED, RADIUS, useColours } from '../colours'
import { IconButton } from '../icon'
import { Stack } from '../layout'
import { RowButton, Rows } from '../rows/group'
import { Heading, Text } from '../text'
import { AtButton, placeOf, useHasRoom, type Place } from './at-button'
import { Sheet, SheetTitle } from './sheet'

const CloseMenu = createContext<() => void>(() => undefined)

/** What a menu can have, in the order of every menu. A screen reader says the names. */
export const MENU_GROUPS = ['Open and share', 'Change', 'Remove', 'Delete'] as const

interface MoreMenuProps {
  /** What the entries are about. Each row has this button, so a screen reader says it too. */
  title: string
  /** What there is to know about it. */
  facts?: ReactNode
  /** Of the three dots. */
  colour?: ComponentProps<typeof IconButton>['colour']
  /** Each is a <MenuGroup>. */
  children: ReactNode
}

/** What is seldom needed, one touch further: in a panel, or beside the three dots where there is room. */
export function MoreMenu({ title, facts, colour, children }: MoreMenuProps) {
  const button = useRef<HostInstance>(null)
  const [opened, setOpened] = useState<{ place: Place | null } | null>(null)
  const hasRoom = useHasRoom()
  const close = () => setOpened(null)
  const label = `More: ${title}`
  const groups = <CloseMenu value={close}>{children}</CloseMenu>
  return (
    <>
      <IconButton
        ref={button}
        name="more"
        size={22}
        colour={colour}
        label={label}
        accessibilityState={{ expanded: opened !== null }}
        onPress={() => setOpened({ place: hasRoom ? placeOf(button.current) : null })}
      />
      {opened?.place ? (
        <AtButton place={opened.place} label={label} onClose={close}>
          <ScrollView
            style={{ flexGrow: 0, borderRadius: RADIUS.large }}
            contentContainerStyle={{ gap: 8 }}
          >
            <Stack gap={4} style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
              <Heading size="normal" numberOfLines={2}>
                {title}
              </Heading>
              {facts}
            </Stack>
            {groups}
          </ScrollView>
        </AtButton>
      ) : (
        opened && (
          <Sheet label={label} onClose={close}>
            <View>
              <SheetTitle title={title} onClose={close} />
              {facts && <Stack gap={4}>{facts}</Stack>}
            </View>
            <Stack gap={8}>{groups}</Stack>
          </Sheet>
        )
      )}
    </>
  )
}

interface MenuGroupProps {
  name: (typeof MENU_GROUPS)[number]
  children: ReactNode
}

/** Entries that do something alike. Without any, there is no group. */
export const MenuGroup = ({ name, children }: MenuGroupProps) =>
  Children.toArray(children).length > 0 && (
    <Rows accessibilityRole="list" accessibilityLabel={name}>
      {children}
    </Rows>
  )

interface MenuButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /** The menu stays open, for what is often pressed several times. */
  staysOpen?: boolean
  /** It deletes something. */
  isDeleting?: boolean
  children: string
}

/** Does something and closes the menu that it is in. */
export function MenuButton(props: MenuButtonProps) {
  const { children, onPress, staysOpen, isDeleting, disabled, accessibilityState, ...others } =
    props
  const { foreground } = useColours()
  const close = use(CloseMenu)
  return (
    <RowButton
      isLow
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true, ...accessibilityState }}
      disabled={disabled}
      onPress={(event) => {
        if (!staysOpen) close()
        onPress?.(event)
      }}
      {...others}
    >
      <Text
        isBold
        tone={isDeleting ? 'error' : 'normal'}
        style={[{ flex: 1 }, disabled && { color: foreground + FADED.words }]}
      >
        {children}
      </Text>
    </RowButton>
  )
}
