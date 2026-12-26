import type { CopiedLinks } from '@shared/api'
import { AppVersion } from '@/components/app-update'
import { EngineVersions } from '@/components/engine-versions'
import { AiSettings } from '@/components/settings/ai-settings'
import { Note, SettingLine, SwitchLine } from '@/components/settings/line'
import { PickOne } from '@/components/settings/pick-one'
import { SignInSettings } from '@/components/settings/sign-in-settings'
import { RadioChoices } from '@/components/ui/radio-choices'
import { useAppStore } from '@shared/ui/app-store'
import { useAppUpdateStore } from '@shared/ui/app-update-store'
import { themeChoices } from '@shared/ui/settings-choices'

const THEMES = themeChoices('Same as Windows')
const COPIED_LINKS: { value: CopiedLinks; label: string; short: string }[] = [
  { value: 'fill', label: 'Fill in when I open Grabmux', short: 'When I open Grabmux' },
  { value: 'notify', label: 'Also tell me at once', short: 'Also at once' },
  { value: 'off', label: 'Off', short: 'Off' },
]

const chosenOf = <T extends { value: string }>(choices: T[], chosen: string) =>
  choices.find(({ value }) => value === chosen)

/** How Grabmux itself behaves on this PC. */
export function AppSettings() {
  const { settings, setTheme, setCopiedLinks, setNotifications } = useAppStore()
  const { status } = useAppUpdateStore()
  if (!settings) return null
  const { theme, copiedLinks } = settings
  return (
    <>
      <SettingLine name="Theme" value={chosenOf(THEMES, theme)?.label}>
        <div className="flex">
          <RadioChoices
            label="Theme"
            choices={THEMES}
            chosen={theme}
            onChange={(theme) => void setTheme(theme)}
          />
        </div>
      </SettingLine>
      <SettingLine name="Use copied links" value={chosenOf(COPIED_LINKS, copiedLinks)?.short}>
        <PickOne
          label="Use copied links"
          choices={COPIED_LINKS}
          chosen={copiedLinks}
          onChange={(copiedLinks) => void setCopiedLinks(copiedLinks)}
        />
        <Note>
          When you go to Grabmux after copying a video link, the link is already filled in. Windows
          can also show a notification as soon as you copy one, while Grabmux is open. Anything else
          that you copied is ignored and never kept.
        </Note>
      </SettingLine>
      <SwitchLine
        name="Notifications"
        note="Windows tells you when a download or the queue ends while another window is in front."
        isOn={settings.notifications}
        onChange={(isOn) => void setNotifications(isOn)}
      />
      <SignInSettings />
      <AiSettings />
      <SettingLine
        name="Versions"
        value={status?.update ? `${status.update} is available` : status?.installed}
      >
        <AppVersion />
        <EngineVersions />
      </SettingLine>
    </>
  )
}
