import type { Settings } from '@shared/messages/settings'
import { Appearance } from 'react-native'
import engine from '../../modules/grabmux-engine'
import { coloursFrom, useWallpaper } from '../ui/colours'

let latest = ''

/** Light or dark, and the colours of the wallpaper if the user wants them. */
export function applyTheme(settings: Pick<Settings, 'theme' | 'wallpaperColours'>): void {
  Appearance.setColorScheme(settings.theme === 'system' ? 'unspecified' : settings.theme)
  const tones = settings.wallpaperColours ? engine.wallpaperTones() : null
  const now = JSON.stringify(tones)
  // Nothing is drawn again while they are the same.
  if (now === latest) return
  latest = now
  useWallpaper.setState({ colours: tones && coloursFrom(tones) })
}
