import engine from '../../modules/grabmux-engine'
import { runProgram } from '../../src/platform/run-program'
import parts from './ffmpeg-parts.json'
import { check, same, test } from './harness'

async function run(file: string, args: string[], cwd: string): Promise<string[]> {
  const lines: string[] = []
  const program = runProgram({ file, args, cwd, onLine: (line) => lines.push(line) })
  const { code } = await program.finished
  check(code === 0, `${args.join(' ')} ended with ${code}: ${lines.join('\n')}`)
  return lines
}

/** desktop/tests/engine/ffmpeg-parts.test.ts does the same with the FFmpeg for Windows. */
test('uses each part of FFmpeg for sound, pictures and subtitles', async () => {
  const { python, ffmpeg, ffprobe } = await engine.prepare(false)
  const folder = `${engine.folders().work}/ffmpeg-parts`
  await engine.makeFolder(folder)
  await engine.copyAsset('self-test-audio.webm', `${folder}/sound.webm`)
  await engine.writeText(`${folder}/text.srt`, parts['text.srt'], false)
  const save = 'import base64, sys; open("cover.webp", "wb").write(base64.b64decode(sys.argv[1]))'
  await run(python, ['-c', save, parts['cover.webp']], folder)
  for (const { name, args, streams } of parts.steps) {
    await run(ffmpeg, ['-v', 'error', '-nostdin', '-y', ...args], folder)
    const show = ['-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'csv=p=0']
    same(await run(ffprobe, [...show, args.at(-1) ?? ''], folder), streams, name)
  }
  await engine.remove(folder)
})
