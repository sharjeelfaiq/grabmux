import { FUNCTIONS } from '@shared/facts/app/functions'
import type { CopiedLinks, WhenClosed } from '@shared/api'
import { AppVersion } from '@/features/app/app-update'
import { EngineVersions } from '@/features/engines/engine-versions'
import { AiSettings } from './ai-settings'
import { Buttons, Note, SettingLine, SwitchLine } from '../../ui/rows/line'
import { PickOne } from './pick-one'
import { SignInSettings } from './sign-in-settings'
import { TerminalSettings } from './terminal-settings'
import { Block } from '@/ui/rows/block'
import { Button } from '@/ui/button'
import { Connected } from '@/ui/connected'
import { LineButton } from '@/ui/line-button'
import { playSound } from '@/features/listen/play-sound'
import { useAppStore } from '@shared/ui/app/app-store'
import { useAppUpdateStore } from '@shared/ui/app/app-update-store'
import { SOUND_CHOICES, SOUNDS_NOTE, themeChoices } from '@shared/ui/settings/settings-choices'

const THEMES = themeChoices('Same as Windows')
const COPIED_LINKS: { value: CopiedLinks; label: string; short: string }[] = [
  { value: 'fill', label: 'Fill in when I open Grabmux', short: 'When I open Grabmux' },
  { value: 'notify', label: 'Also tell me at once', short: 'Also at once' },
  { value: 'off', label: 'Off', short: 'Off' },
]
const WHEN_CLOSED: { value: WhenClosed; label: string }[] = [
  { value: 'ask', label: 'Ask each time' },
  { value: 'hide', label: 'Keep running' },
  { value: 'exit', label: 'Exit' },
]

const chosenOf = <T extends { value: string }>(choices: T[], chosen: string) =>
  choices.find(({ value }) => value === chosen)

/** How Grabmux itself behaves on this PC. */
export function AppSettings() {
  const { settings, setTheme, setCopiedLinks, setNotifications, setSounds, setWhenClosed } =
    useAppStore()
  const openPage = useAppStore((state) => state.openPage)
  const { status } = useAppUpdateStore()
  if (!settings) return null
  const { theme, copiedLinks, whenClosed } = settings
  return (
    <>
      <Block>
        <SettingLine name="Theme" value={chosenOf(THEMES, theme)?.label}>
          <Connected
            label="Theme"
            choices={THEMES}
            chosen={theme}
            onChange={(theme) => void setTheme(theme)}
          />
        </SettingLine>
      </Block>
      <Block>
        <SettingLine name="Use copied links" value={chosenOf(COPIED_LINKS, copiedLinks)?.short}>
          <PickOne
            label="Use copied links"
            choices={COPIED_LINKS}
            chosen={copiedLinks}
            onChange={(copiedLinks) => void setCopiedLinks(copiedLinks)}
          />
          <Note>
            When you go to Grabmux after copying a video link, the link is already filled in.
            Windows can also show a notification as soon as you copy one, while Grabmux is open.
            Anything else that you copied is ignored and never kept.
          </Note>
        </SettingLine>
        <SwitchLine
          name="Notifications"
          note="Windows tells you when a download or the queue ends while another window is in front."
          isOn={settings.notifications}
          onChange={(isOn) => void setNotifications(isOn)}
        />
        <SwitchLine
          name="Sounds"
          note={SOUNDS_NOTE}
          isOn={settings.sounds}
          onChange={(isOn) => void setSounds(isOn)}
        >
          <Buttons>
            {SOUND_CHOICES.map(({ sound, label }) => (
              <Button key={sound} onClick={() => playSound(sound)}>
                {label}
              </Button>
            ))}
          </Buttons>
        </SwitchLine>
        <SettingLine name="Close button" value={chosenOf(WHEN_CLOSED, whenClosed)?.label}>
          <Connected
            label="Close button"
            choices={WHEN_CLOSED}
            chosen={whenClosed}
            onChange={(whenClosed) => void setWhenClosed(whenClosed)}
          />
          <Note>
            While it keeps running, Grabmux is with the hidden icons beside the clock. A minimised
            window goes there too. Before a running download is stopped, Grabmux always asks.
          </Note>
        </SettingLine>
      </Block>
      <Block>
        <SignInSettings />
        <TerminalSettings />
        <AiSettings />
      </Block>
      <Block>
        <SettingLine
          name={FUNCTIONS.versions.name}
          value={status?.update ? `${status.update} is available` : status?.installed}
        >
          <AppVersion />
          <EngineVersions />
        </SettingLine>
        <LineButton name={FUNCTIONS.appsPage.name} onClick={() => openPage('apps')} />
      </Block>
    </>
  )
}
