import { wallpapers } from '../native/wallpapers'

/** As in "settings+wallpaper-blue". */
const wallpaper = /wallpaper-(\w+)/.exec(location.hash)?.[1] ?? ''

export default {
  wallpaperTones: () => wallpapers[wallpaper] ?? null,
  feel: () => undefined,
  isSharing: () => location.hash.includes('shared'),
  shareReady: () => Promise.resolve(true),
  closeShare: () => Promise.resolve(),
  openFromShare: () => Promise.resolve(),
  has24Hours: () => location.search.includes('24'),
  pickTime: () => Promise.resolve('07:45'),
  canStartOnTime: () => Promise.resolve(!location.search.includes('refused')),
  addListener: () => ({ remove: () => undefined }),
  folders: () => ({ files: '/files', work: '/work', cache: '/cache', programs: '/programs' }),
  describeFolder: () => Promise.resolve({ name: 'Holiday videos' }),
  signState: () => Promise.resolve('refused'),
  setButtonsForDark: () => Promise.resolve(),
  // The lines at the icon of the app.
  showShortcuts: () => Promise.resolve(),
  takeShortcut: () => Promise.resolve(null),
  hasFocus: () => Promise.resolve(true),
  shareFiles: () => Promise.resolve(),
  hasDrive: () => !location.hash.includes('no-drive'),
  toDrive: () => Promise.resolve(true),
  // The player of saved sound.
  open: () => Promise.resolve(),
  setSpeed: () => Promise.resolve(),
  setPicture: () => Promise.resolve(),
  statusApps: () => Promise.resolve(['com.whatsapp', 'com.whatsapp.w4b']),
  // As when the folder cannot be read for a moment. What the scene has set stays open.
  listStatuses: () => Promise.resolve({ state: 'failed' }),
  watchHeadphones: () => Promise.resolve(),
  statusPicture: async (uri: string) => {
    if (!uri.endsWith('.jpg')) return null
    const picture = await (await fetch(uri)).arrayBuffer()
    return btoa([...new Uint8Array(picture)].map((byte) => String.fromCharCode(byte)).join(''))
  },
}
