import type { GrabmuxApi } from '@shared/api'
import engine from '../../modules/grabmux-engine'
import { startBackend } from '../../src/backend/start-backend'
import { runProgram } from '../../src/platform/run-program'
import { same } from './harness'
import { SERVER } from './local-video'

interface OwnServer {
  name: string
  /** What FFmpeg makes of h264.mp4 and aac.m4a. */
  make: string[]
  /** What Python runs in the folder with it. */
  serve: string[]
  /** What yt-dlp would say about it. */
  info: object
}

/** The clip of three seconds, this many times. */
export const often = (times: number) =>
  ['h264.mp4', 'aac.m4a'].flatMap((name) => ['-stream_loop', `${times - 1}`, '-i', name])

/** Runs the whole backend with streams that the phone makes and serves by itself. */
export async function withOwnServer(
  { name, make, serve, info }: OwnServer,
  run: (client: GrabmuxApi) => Promise<void>,
): Promise<void> {
  const { python, ffmpeg } = await engine.prepare(false)
  const folder = `${engine.folders().files}/${name}`
  await engine.makeFolder(folder)
  for (const file of ['h264.mp4', 'aac.m4a']) {
    await engine.download(`${SERVER}/${file}`, `${folder}/${file}`, 1e6)
  }
  const args = ['-v', 'error', '-nostdin', '-y', ...make]
  const making = runProgram({ file: ffmpeg, args, cwd: folder })
  same((await making.finished).code, 0, 'Making the streams')
  await engine.writeText(`${folder}/info.json`, JSON.stringify(info), false)
  const server = runProgram({ file: python, args: serve, cwd: folder })
  try {
    const { client } = await startBackend({
      version: '1.0.0',
      isRelease: false,
      databaseName: `${name}-${Date.now()}.db`,
      changePrograms: (programs) => {
        const { leadingArgs = [], ...ytDlp } = programs.ytDlp
        const args = [...leadingArgs, '--load-info-json', `${folder}/info.json`]
        return { ...programs, ytDlp: { ...ytDlp, leadingArgs: args } }
      },
    })
    await run(client)
  } finally {
    await server.stop()
  }
  await engine.remove(folder)
}
