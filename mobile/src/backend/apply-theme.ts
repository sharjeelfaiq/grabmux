import type { Settings } from '@shared/messages/settings'
import { Appearance, AppState } from 'react-native'
import engine from '../../modules/grabmux-engine'
import { coloursFrom, useWallpaper } from '../ui/colours'

type Look = Pick<Settings, 'theme' | 'wallpaperColours'>

let latest = ''

/** Light or dark, and the colours of the wallpaper if the user wants them. */
export function applyTheme(settings: Look): void {
  Appearance.setColorScheme(settings.theme === 'system' ? 'unspecified' : settings.theme)
  const tones = settings.wallpaperColours ? engine.wallpaperTones() : null
  const now = JSON.stringify(tones)
  // Nothing is drawn again while they are the same.
  if (now === latest) return
  latest = now
  useWallpaper.setState({ colours: tones && coloursFrom(tones) })
}

/** The look of now, and a new one as soon as Android has other colours. */
export function followWallpaper(look: () => Look): void {
  const apply = () => applyTheme(look())
  apply()
  engine.addListener('onWallpaper', apply)
  // Android tells no app of it that sleeps behind others.
  AppState.addEventListener('change', (state) => state === 'active' && apply())
}
