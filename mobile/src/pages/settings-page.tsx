import { useAppStore } from '@shared/ui/app-store'
import { SETTINGS_GROUPS, type SettingsGroup } from '@shared/ui/settings-choices'
import type { ComponentType } from 'react'
import { ScrollView } from 'react-native'
import { PageLayout } from '../components/page-layout'
import { AppSettings } from '../components/settings/app-settings'
import { FileSettings } from '../components/settings/file-settings'
import { InternetSettings } from '../components/settings/internet-settings'
import { SavingSettings } from '../components/settings/saving-settings'
import { SignInSettings } from '../components/settings/sign-in-settings'
import { Button } from '../ui/button'
import { Appearing } from '../ui/moving-page'

const GROUPS: Record<SettingsGroup, ComponentType> = {
  Saving: SavingSettings,
  Files: FileSettings,
  Internet: InternetSettings,
  'Sign-ins': SignInSettings,
  App: AppSettings,
}

/** One group at a time, with the names of all of them above it. */
export function SettingsPage() {
  const { settingsGroup: open, openGroup } = useAppStore()
  const Group = GROUPS[open]
  return (
    <PageLayout
      key={open}
      title="Settings"
      top={
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 4, gap: 6 }}
        >
          {SETTINGS_GROUPS.map((group) => (
            <Button key={group} isSmall isOn={group === open} onPress={() => openGroup(group)}>
              {group}
            </Button>
          ))}
        </ScrollView>
      }
    >
      <Appearing>
        <Group />
      </Appearing>
    </PageLayout>
  )
}
