import { runProgram } from '@platform/run-program'
import { errorText } from '@shared/backend/common/error-text'
import { SelfTestError } from './programs'

export const asSelfTestError = (error: unknown): SelfTestError =>
  error instanceof SelfTestError ? error : new SelfTestError(errorText(error))

/** Answers with the lines that a program printed. */
export async function runForTest(
  file: string,
  args: string[],
  timeLimitMs: number,
): Promise<string[]> {
  const lines: string[] = []
  const onLine = (line: string) => lines.push(line)
  const { code } = await runProgram({ file, args, timeLimitMs, onLine }).finished
  if (code !== 0) throw new SelfTestError(`${file} ended with ${code}: ${lines.join('\n')}`)
  return lines
}

export const TEST_CLIP = { id: 'self_test', title: 'Self-test', durationSeconds: 1 }

interface TestFormat {
  ext: string
  protocol: string
  url: string
}

/** What yt-dlp would say about the clip of the self-test. */
export const testClipInfo = (page: string, video: TestFormat, audio: TestFormat): string =>
  JSON.stringify({
    _type: 'video',
    id: TEST_CLIP.id,
    title: TEST_CLIP.title,
    duration: TEST_CLIP.durationSeconds,
    extractor: 'generic',
    extractor_key: 'Generic',
    webpage_url: page,
    formats: [
      { ...audio, format_id: 'a', vcodec: 'none', acodec: 'opus' },
      { ...video, format_id: 'v', vcodec: 'vp9', acodec: 'none' },
    ],
  })
