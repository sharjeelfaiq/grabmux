import type { ComponentType } from 'react'
import { AppSettings } from '@/features/settings/app-settings'
import { HelpSettings } from '@/features/settings/help-settings'
import { InternetSettings } from '@/features/settings/internet-settings'
import { ListSettings } from '@/features/settings/list-settings'
import { SavingSettings } from '@/features/settings/saving-settings'
import { PANE } from '@/ui/rows/block'
import { OpenedLine } from '@/ui/rows/line'
import { keepLine } from '@/ui/page'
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
    <main
      ref={keepLine}
      className="min-h-0 flex-1 overflow-auto [scrollbar-gutter:stable] px-4 pt-3 pb-8 md:px-7"
    >
      <div className="mx-auto flex max-w-236 flex-wrap items-start gap-x-6 gap-y-4 md:gap-x-12">
        <h1 className="basis-full text-2xl font-bold">Settings</h1>
        <nav
          aria-label="Settings"
          // Above the lines, they scroll with them.
          className="-ml-2 flex shrink-0 gap-0.5 not-narrow:sticky not-narrow:top-0 not-narrow:w-32 not-narrow:flex-col md:-ml-4 md:w-44 narrow:basis-full narrow:flex-wrap"
        >
          {SETTINGS_GROUPS.map((group) => (
            <button
              key={group}
              type="button"
              aria-current={group === open ? 'page' : undefined}
              onClick={() => openGroup(group)}
              className="min-h-10 rounded-[20px] px-4 text-left narrow:px-3 slim:flex-auto slim:px-1 slim:text-center font-semibold text-muted-foreground hover:bg-muted hover:text-foreground active:rounded-md aria-[current]:bg-chosen aria-[current]:text-foreground"
            >
              {group}
            </button>
          ))}
        </nav>
        <section
          key={open}
          aria-label={open}
          className={`beside max-w-180 flex-1 narrow:basis-full ${PANE}`}
        >
          <OpenedLine value={settingsLine}>{settings && <Group />}</OpenedLine>
        </section>
      </div>
    </main>
  )
}
