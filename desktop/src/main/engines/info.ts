import type { EngineInfo } from '@shared/backend/backend'
import engines from '../../../engines.json'

/** The programs that came with Grabmux, for the page About. */
export const engineInfo: EngineInfo[] = [
  { name: 'yt-dlp', title: 'yt-dlp', program: 'ytDlp', ...pick('yt-dlp') },
  { name: 'deno', title: 'Deno', program: 'js', ...pick('deno') },
  { name: 'ffmpeg', title: 'FFmpeg', program: 'ffmpeg', ...pick('ffmpeg') },
]

function pick(name: keyof typeof engines) {
  const { version, licence } = engines[name]
  return { version, licence }
}
