import { FUNCTIONS } from '@shared/facts/app/functions'
import type { SettingsReply } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { themeChoices } from '@shared/ui/settings/settings-choices'
import { useState } from 'react'
import engine from '../../../modules/grabmux-engine'
import { Connected } from '../../ui/connected'
import { SettingLine, SwitchLine } from '../../ui/rows/line'

const THEMES = themeChoices('Same as the phone')
const { name: WALLPAPER } = FUNCTIONS.wallpaperColours

export function ThemeSetting({ settings }: { settings: SettingsReply }) {
  const { setTheme, setWallpaperColours } = useAppStore()
  // Android makes them since version 12.
  const [isThere] = useState(() => engine.wallpaperTones() !== null)
  const theme = THEMES.find(({ value }) => value === settings.theme)?.label ?? ''
  const hasColours = isThere && settings.wallpaperColours
  return (
    <SettingLine name="Theme" value={hasColours ? `${theme}, ${WALLPAPER.toLowerCase()}` : theme}>
      <Connected
        label="Theme"
        choices={THEMES}
        chosen={settings.theme}
        onChange={(theme) => void setTheme(theme)}
      />
      {isThere && (
        <SwitchLine
          name={WALLPAPER}
          note="Grabmux takes the colors that Android makes from your wallpaper. Its logo stays yellow."
          isOn={settings.wallpaperColours}
          onChange={(isOn) => void setWallpaperColours(isOn)}
        />
      )}
    </SettingLine>
  )
}
