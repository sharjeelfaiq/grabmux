import type { Programs } from '@shared/backend/engines/programs'
import engine from '../../modules/grabmux-engine'
import { videoInfo } from '../video-info'

/** scripts/emulator/video-server.mjs, as the emulator finds it. */
export const SERVER = 'http://10.0.2.2:8787'
export const control = async (query: string) => void (await fetch(`${SERVER}/control?${query}`))

/** A video that no phone has room for. */
const makeHuge = (info: ReturnType<typeof videoInfo>) => ({
  ...info,
  formats: info.formats.map((format) => ({ ...format, filesize: 5e12 })),
})

/** Starts yt-dlp a while later, so that a test can do something before the details are there. */
const LATER = `
import runpy, sys, time
time.sleep(15)
sys.argv = sys.argv[1:]
runpy.run_path(sys.argv[0], run_name='__main__')
`

/** Makes the real yt-dlp read the clip of the video server instead of a video on YouTube. */
export async function useLocalVideo({ isHuge = false, isUnhurried = false } = {}): Promise<
  (programs: Programs) => Programs
> {
  const file = `${engine.folders().files}/test-info.json`
  await engine.writeText(
    file,
    JSON.stringify(isHuge ? makeHuge(videoInfo(SERVER)) : videoInfo(SERVER)),
    false,
  )
  return (programs) => {
    const { leadingArgs: usual = [], ...ytDlp } = programs.ytDlp
    const leadingArgs = isUnhurried ? ['-c', LATER, ...usual] : usual
    return {
      ...programs,
      ytDlp: { ...ytDlp, leadingArgs: [...leadingArgs, '--load-info-json', file] },
    }
  }
}
