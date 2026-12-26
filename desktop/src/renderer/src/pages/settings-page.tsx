import type { ComponentType } from 'react'
import { AppSettings } from '@/components/settings/app-settings'
import { FileSettings } from '@/components/settings/file-settings'
import { InternetSettings } from '@/components/settings/internet-settings'
import { SavingSettings } from '@/components/settings/saving-settings'
import { SignInSettings } from '@/components/settings/sign-in-settings'
import { useAppStore } from '@shared/ui/app-store'
import { SETTINGS_GROUPS, type SettingsGroup } from '@shared/ui/settings-choices'
import { cn } from '@/lib/utils'

const GROUPS: Record<SettingsGroup, ComponentType> = {
  Saving: SavingSettings,
  Files: FileSettings,
  Internet: InternetSettings,
  'Sign-ins': SignInSettings,
  App: AppSettings,
}

/** One group at a time, with the names of all of them beside it. */
export function SettingsPage() {
  const { settings, settingsGroup: open, openGroup } = useAppStore()
  const Group = GROUPS[open]
  return (
    <main className="flex min-h-0 flex-1 flex-col gap-x-14 gap-y-4 overflow-auto px-4 pt-1 pb-7 sm:flex-row md:px-7">
      <div className="shrink-0 sm:sticky sm:top-0 sm:w-40 sm:self-start md:w-52">
        <h1 className="mb-4 text-[26px] leading-tight font-bold">Settings</h1>
        <nav aria-label="Settings" className="flex flex-wrap gap-1 sm:flex-col">
          {SETTINGS_GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              aria-current={group === open ? 'page' : undefined}
              onClick={() => openGroup(group)}
              className={cn(
                'min-h-10 rounded-md px-3.5 text-left font-semibold',
                group === open ? 'bg-foreground text-background' : 'hover:bg-muted',
              )}
            >
              {group}
            </button>
          ))}
        </nav>
      </div>
      <section key={open} aria-label={open} className="beside max-w-170 min-w-0 flex-1">
        <h2 className="mb-3 text-[22px] leading-tight font-bold">{open}</h2>
        {settings && <Group />}
      </section>
    </main>
  )
}
