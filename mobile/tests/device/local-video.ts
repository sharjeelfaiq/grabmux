import type { Programs } from '@shared/backend/engines/programs'
import engine from '../../modules/grabmux-engine'
import { videoInfo } from '../video-info'

/** scripts/emulator/video-server.mjs, as the emulator finds it. */
export const SERVER = 'http://10.0.2.2:8787'
export const control = async (query: string) => void (await fetch(`${SERVER}/control?${query}`))

/** Makes the real yt-dlp read the clip of the video server instead of a video on YouTube. */
export async function useLocalVideo(): Promise<(programs: Programs) => Programs> {
  const file = `${engine.folders().files}/test-info.json`
  await engine.writeText(file, JSON.stringify(videoInfo(SERVER)), false)
  return (programs) => {
    const { leadingArgs = [], ...ytDlp } = programs.ytDlp
    return {
      ...programs,
      ytDlp: { ...ytDlp, leadingArgs: [...leadingArgs, '--load-info-json', file] },
    }
  }
}
