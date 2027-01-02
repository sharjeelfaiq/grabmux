import type { MenuGroupName, MenuStep } from '@shared/ui/common/menu-groups'
import type { Way } from '@shared/ui/common/way'
import {
  Children,
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from 'react'
import { AccessibilityInfo, View, type HostInstance, type PressableProps } from 'react-native'
import { FADED, useColours } from '../colours'
import { Icon, IconButton } from '../icon'
import { Stack } from '../layout'
import { RowButton, Rows } from '../rows/group'
import { Heading, Text } from '../text'
import { AtButton, placeOf, useHasRoom, type Place } from './at-button'
import { DarkButton } from './dark-line'
import { Sheet, SheetTitle } from './sheet'
import { SheetRoom } from './sheet-room'

/** Where the screen reader goes when the level has changed, and a keyboard too, if one was used. */
interface Arrival {
  hasKeys: boolean
}

interface MenuActions {
  close: () => void
  goDeeper: (hasKeys: boolean) => void
  /** Somebody has just come back from the step. */
  back: Arrival | null
}
const Menu = createContext<MenuActions>({
  close: () => undefined,
  goDeeper: () => undefined,
  back: null,
})

interface MoreMenuProps {
  /** What the entries are about. Each row has this button, so a screen reader says it too. */
  title: string
  /** What there is to know about it. */
  facts?: ReactNode
  /** Of the three dots. */
  colour?: ComponentProps<typeof IconButton>['colour']
  /** On a dark line, this word stands in place of the three dots. */
  word?: string
  /** What is behind its <StepButton>. */
  step?: MenuStep | null
  /** Each is a <MenuGroup>. */
  children: ReactNode
}

interface Opened extends Arrival {
  place: Place | null
  /** To the level that is shown, after another one. */
  way?: Way
}

/** What is seldom needed, one touch further: in a panel, or beside the three dots where there is room. */
export function MoreMenu({ title, facts, colour, word, step, children }: MoreMenuProps) {
  const button = useRef<HostInstance>(null)
  const [opened, setOpened] = useState<Opened | null>(null)
  const hasRoom = useHasRoom()
  const close = () => setOpened(null)
  const about = {
    ref: button,
    accessibilityState: { expanded: opened !== null },
    onPress: () => setOpened({ place: hasRoom ? placeOf(button.current) : null, hasKeys: false }),
  }
  const { place, way, hasKeys = false } = opened ?? {}
  const now = way === 'deeper' ? step : null
  const go = (way: Way, hasKeys: boolean) => setOpened(opened && { ...opened, way, hasKeys })
  const back = now ? () => go('back', hasKeys) : undefined
  const label = `${now?.name ?? word ?? 'More'}: ${title}`
  const name = now?.name ?? word
  const heading = name ?? title
  const under = name ? (
    <Text size="small" tone="muted" numberOfLines={2}>
      {title}
    </Text>
  ) : (
    facts
  )
  const actions = {
    close,
    goDeeper: (hasKeys: boolean) => go('deeper', hasKeys),
    back: way === 'back' ? { hasKeys } : null,
  }
  const groups = (
    <Menu value={actions}>
      {now ? (
        <MenuGroup name={now.group}>
          {now.lines.map(({ name, run }, index) => (
            <MenuButton
              key={name}
              accessibilityLabel={`${name}: ${title}`}
              arrival={index === 0 ? { hasKeys } : null}
              onPress={run}
            >
              {name}
            </MenuButton>
          ))}
        </MenuGroup>
      ) : (
        children
      )}
    </Menu>
  )
  return (
    <>
      {word ? (
        <DarkButton {...about} accessibilityHint={OPENS_MORE}>
          {word}
        </DarkButton>
      ) : (
        <IconButton {...about} name="more" size={22} colour={colour} label={`More: ${title}`} />
      )}
      {place ? (
        <AtButton place={place} label={label} way={way} onClose={close} onBack={back}>
          <Stack gap={4} style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {back && (
                <IconButton name="back" label="Back" onPress={back} style={{ marginLeft: -14 }} />
              )}
              <Heading size="normal" numberOfLines={2} style={{ flexShrink: 1 }}>
                {heading}
              </Heading>
            </View>
            {under}
          </Stack>
          {groups}
        </AtButton>
      ) : (
        opened && (
          // The two levels are sheets in one window, so Android sees a step and no new menu.
          <SheetRoom>
            <Sheet key={now ? 'step' : 'menu'} label={label} onClose={close} onBack={back}>
              <View>
                <SheetTitle title={heading} onBack={back} onClose={close} />
                {under && <Stack gap={4}>{under}</Stack>}
              </View>
              <Stack gap={8}>{groups}</Stack>
            </Sheet>
          </SheetRoom>
        )
      )}
    </>
  )
}

interface MenuGroupProps {
  name: MenuGroupName
  children: ReactNode
}

/** Entries that do something alike. Without any, there is no group. */
export const MenuGroup = ({ name, children }: MenuGroupProps) =>
  Children.toArray(children).length > 0 && (
    <Rows accessibilityRole="list" accessibilityLabel={name}>
      {children}
    </Rows>
  )

/** For the line that has just come. Android lets only this property give the focus of a keyboard to a row. */
function useArrival(arrival: Arrival | null) {
  const line = useRef<HostInstance>(null)
  const arrives = arrival !== null
  useEffect(() => {
    if (arrives && line.current) AccessibilityInfo.sendAccessibilityEvent(line.current, 'focus')
  }, [arrives])
  return { ref: line as Ref<HostInstance>, hasTVPreferredFocus: arrival?.hasKeys === true }
}

interface MenuButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  /** The menu stays open, for what is often pressed several times. */
  staysOpen?: boolean
  /** It deletes something. */
  isDeleting?: boolean
  arrival?: Arrival | null
  children: string
}

/** Does something and closes the menu that it is in. */
export function MenuButton(props: MenuButtonProps) {
  const { children, onPress, staysOpen, isDeleting, disabled, accessibilityState, ...rest } = props
  const { arrival = null, ...others } = rest
  const { foreground } = useColours()
  const { close } = use(Menu)
  return (
    <RowButton
      isLow
      {...useArrival(arrival)}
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

const OPENS_MORE = 'Shows more choices'

/** Leads to the step of its menu, which the sign at its end says to the eye. */
export function StepButton({ name, label }: { name: string; label: string }) {
  const { goDeeper, back } = use(Menu)
  const hasKeys = useRef(false)
  return (
    <RowButton
      isLow
      {...useArrival(back)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={OPENS_MORE}
      // Android tells this only to a keyboard, never to a finger.
      onFocus={() => void (hasKeys.current = true)}
      onBlur={() => void (hasKeys.current = false)}
      onPress={() => goDeeper(hasKeys.current)}
    >
      <Text isBold style={{ flex: 1 }}>
        {name}
      </Text>
      <Icon name="next" size={18} colour="muted-foreground" />
    </RowButton>
  )
}
