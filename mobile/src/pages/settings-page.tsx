import { useAppStore } from '@shared/ui/app/app-store'
import { SETTINGS_GROUPS, type SettingsGroup } from '@shared/ui/settings/settings-choices'
import { useLayoutEffect, useRef, type ComponentRef, type ComponentType } from 'react'
import { ScrollView, View } from 'react-native'
import { PageLayout } from '../features/app/page-layout'
import { AppSettings, HelpSettings, ListSettings } from '../features/settings/app-settings'
import { InternetSettings } from '../features/settings/internet-settings'
import { SavingSettings } from '../features/settings/saving-settings'
import { useWindowShape } from '../ui/room'
import { RowButton, Rows, RowWords } from '../ui/rows/group'
import { OpenedLine } from '../ui/rows/line'

const GROUPS: Record<SettingsGroup, ComponentType> = {
  Saving: SavingSettings,
  Internet: InternetSettings,
  App: AppSettings,
  Lists: ListSettings,
  Help: HelpSettings,
}
const choose = (settingsGroup: SettingsGroup) => useAppStore.setState({ settingsGroup })

/** All settings below each other, one line each. In a wide window, the groups are at the left of the open one. */
export function SettingsPage() {
  const { hasTwo } = useWindowShape()
  const open = useAppStore((state) => state.settingsGroup)
  const { scroll, touched, keepTop, look } = useSamePlace(hasTwo, open)
  return (
    <PageLayout
      title="Settings"
      scroll={scroll}
      onScrolled={look}
      beside={hasTwo && <Groups open={open} />}
    >
      <OpenedLine value={useAppStore((state) => state.settingsLine)}>
        {SETTINGS_GROUPS.map((name) => {
          const Shown = GROUPS[name]
          return (
            // The others are only hidden, so that nothing in them begins anew when the window changes.
            <View
              key={name}
              testID={`group ${name}`}
              onLayout={({ nativeEvent }) => keepTop(name, nativeEvent.layout.y)}
              onTouchStart={() => touched(name)}
              style={hasTwo && name !== open && { display: 'none' }}
            >
              <Shown />
            </View>
          )
        })}
      </OpenedLine>
    </PageLayout>
  )
}

const Groups = ({ open }: { open: SettingsGroup }) => (
  <Rows accessibilityRole="tablist" accessibilityLabel="Groups of settings">
    {SETTINGS_GROUPS.map((name) => (
      <RowButton
        key={name}
        accessibilityRole="tab"
        accessibilityState={{ selected: name === open }}
        isChosen={name === open}
        onPress={() => choose(name)}
      >
        <RowWords name={name} />
      </RowButton>
    ))}
  </Rows>
)

/** A window that gets wide opens the group that was in view, and one that gets narrow goes to the open one. */
function useSamePlace(hasTwo: boolean, open: SettingsGroup) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const tops = useRef(new Map<SettingsGroup, number>())
  /** The group that the user sees or has touched last. */
  const seen = useRef<SettingsGroup>(open)
  const wanted = useRef<SettingsGroup | null>(null)
  const before = useRef(hasTwo)
  const goTo = (y: number) => scroll.current?.scrollTo({ y, animated: false })
  useLayoutEffect(() => {
    if (before.current === hasTwo) return
    before.current = hasTwo
    if (hasTwo) choose(seen.current)
    else wanted.current = open
    goTo(0)
  }, [hasTwo, open])
  return {
    scroll,
    touched: (name: SettingsGroup) => void (seen.current = name),
    keepTop: (name: SettingsGroup, top: number) => {
      tops.current.set(name, top)
      if (wanted.current !== name) return
      wanted.current = null
      seen.current = name
      goTo(top)
    },
    look: (y: number) => {
      if (hasTwo || wanted.current) return
      const above = SETTINGS_GROUPS.filter((name) => (tops.current.get(name) ?? Infinity) <= y + 80)
      seen.current = above.at(-1) ?? 'Saving'
    },
  }
}
