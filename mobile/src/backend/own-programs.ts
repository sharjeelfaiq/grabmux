import type { LicenceName } from '@shared/api'
import type { EngineInfo } from '@shared/backend/options'
import engines from '../../engines.json'

export const engineInfo: EngineInfo[] = [
  { name: 'yt-dlp', title: 'yt-dlp', program: 'ytDlp', ...pick('yt-dlp') },
  { name: 'python', title: 'Python', ...pick('python') },
  { name: 'quickjs', title: 'QuickJS', program: 'js', ...pick('quickjs') },
  { name: 'ffmpeg', title: 'FFmpeg', program: 'ffmpeg', ...pick('ffmpeg') },
]

function pick(name: keyof typeof engines) {
  const { version, licence } = engines[name]
  return { version, licence }
}

/** They are in the app as assets, see scripts/licences.mjs. */
export const LICENCES: Partial<Record<LicenceName, string>> = {
  grabmux: 'licence:grabmux.txt',
  'yt-dlp': 'licence:yt-dlp.txt',
  python: 'licence:python.txt',
  quickjs: 'licence:quickjs.txt',
  ffmpeg: 'licence:ffmpeg.txt',
  packages: 'licence:packages.txt',
}
