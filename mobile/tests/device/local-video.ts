import type { Programs } from '@shared/backend/engines/programs'
import engine from '../../modules/grabmux-engine'
import { startLater } from '../start-later'
import { tikTokInfo, videoInfo } from '../video-info'

/** scripts/emulator/video-server.mjs, as the emulator finds it. */
export const SERVER = 'http://10.0.2.2:8787'
export const control = async (query: string) => void (await fetch(`${SERVER}/control?${query}`))

/** A video that no phone has room for. */
const makeHuge = (info: ReturnType<typeof videoInfo>) => ({
  ...info,
  formats: info.formats.map((format) => ({ ...format, filesize: 5e12 })),
})

/** For a clip of three seconds. */
const CHAPTERS = [
  { title: 'One', start_time: 0, end_time: 1 },
  { title: 'Two', start_time: 1, end_time: 2 },
  { title: 'Two', start_time: 2, end_time: 3 },
]

/** The same sound twice, as if one of them were in another language. */
const withLanguages = (formats: ReturnType<typeof videoInfo>['formats']) =>
  formats.flatMap((format) =>
    format.vcodec === 'none'
      ? [
          { ...format, language: 'en', language_preference: 10 },
          { ...format, format_id: `${format.format_id}-1`, language: 'de', language_preference: 1 },
        ]
      : [format],
  )

/** Makes the real yt-dlp read the clip of the video server instead of a video on YouTube. */
export async function useLocalVideo({
  isHuge = false,
  isUnhurried = false,
  isTikTok = false,
  hasChapters = false,
  hasOtherTitle = false,
  hasLanguages = false,
  seconds = 3,
} = {}): Promise<(programs: Programs) => Programs> {
  const file = `${engine.folders().files}/test-info.json`
  const usual = videoInfo(SERVER)
  const info = {
    ...(isHuge ? makeHuge(usual) : usual),
    ...(hasChapters && { chapters: CHAPTERS }),
    duration: seconds,
    ...(hasLanguages && { formats: withLanguages(usual.formats) }),
    ...(hasOtherTitle && { title: 'Local: second clip' }),
  }
  await engine.writeText(file, JSON.stringify(isTikTok ? tikTokInfo(SERVER) : info), false)
  return (programs) => {
    const { leadingArgs: usual = [], ...ytDlp } = programs.ytDlp
    const leadingArgs = isUnhurried ? startLater(15, usual) : usual
    return {
      ...programs,
      ytDlp: { ...ytDlp, leadingArgs: [...leadingArgs, '--load-info-json', file] },
    }
  }
}
