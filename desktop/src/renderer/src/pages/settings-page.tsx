import type { ComponentType } from 'react'
import { AppSettings } from '@/features/settings/app-settings'
import { HelpSettings } from '@/features/settings/help-settings'
import { InternetSettings } from '@/features/settings/internet-settings'
import { ListSettings } from '@/features/settings/list-settings'
import { SavingSettings } from '@/features/settings/saving-settings'
import { OpenedLine } from '@/ui/line'
import { useAppStore } from '@shared/ui/app/app-store'
import { SETTINGS_GROUPS, type SettingsGroup } from '@shared/ui/settings/settings-choices'

const GROUPS: Record<SettingsGroup, ComponentType> = {
  Saving: SavingSettings,
  Internet: InternetSettings,
  App: AppSettings,
  Lists: ListSettings,
  Help: HelpSettings,
}

/** One group at a time, with the names of all of them beside it. Each setting is one line. */
export function SettingsPage() {
  const { settings, settingsGroup: open, settingsLine, openGroup } = useAppStore()
  const Group = GROUPS[open]
  return (
    <main className="min-h-0 flex-1 overflow-auto bg-ground [--row:var(--color-row)] [--row-hover:var(--color-row-hover)] px-4 pt-3 pb-8 md:px-7">
      <h1 className="mb-4 text-[26px] leading-tight font-bold">Settings</h1>
      <div className="flex gap-x-6 md:gap-x-20">
        <nav
          aria-label="Settings"
          className="sticky top-0 flex w-32 shrink-0 flex-col self-start md:w-44"
        >
          {SETTINGS_GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              aria-current={group === open ? 'page' : undefined}
              onClick={() => openGroup(group)}
              className="min-h-11 rounded-full px-4 active:rounded-sm text-left font-semibold text-muted-foreground hover:bg-row-hover hover:text-foreground aria-[current]:bg-chosen aria-[current]:text-foreground"
            >
              {group}
            </button>
          ))}
        </nav>
        <section key={open} aria-label={open} className="beside -mt-1.5 max-w-170 min-w-0 flex-1">
          <OpenedLine value={settingsLine}>{settings && (
              <div className="flex flex-col gap-0.5 overflow-hidden rounded-lg">
                <Group />
              </div>
            )}</OpenedLine>
        </section>
      </div>
    </main>
  )
}
