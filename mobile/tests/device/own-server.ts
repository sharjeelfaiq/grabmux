import type { DownloadEvent, GrabmuxApi } from '@shared/api'
import engine from '../../modules/grabmux-engine'
import { startBackend } from '../../src/backend/start-backend'
import { runProgram } from '../../src/platform/run-program'
import { check, same, until } from './harness'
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

/** The clip again and again as p0.ts, p1.ts and so on. The FFmpeg of the phone writes no lists of them. */
export const pieces = (times: number) => [
  ...['h264.mp4', 'aac.m4a'].flatMap((name) => ['-i', name]),
  ...Array.from({ length: times }, (_, index) => [
    ...['-map', '0', '-map', '1', '-c', 'copy'],
    ...['-mpegts_flags', 'initial_discontinuity'],
    ...['-output_ts_offset', `${3 * index}`, `p${index}.ts`],
  ]).flat(),
]

/** Saves the video, and says how long it took. */
export async function saveTimed(client: GrabmuxApi) {
  const events: DownloadEvent[] = []
  const stop = client.onDownloadEvent((event) => void events.push(event))
  const read = await client.readDetails('https://youtu.be/localvid_01')
  check(read.status === 'ok', JSON.stringify(read))
  const began = Date.now()
  const quality = { kind: 'compatible' } as const
  const reply = await client.startDownload({ videoId: 'localvid_01', quality })
  check(reply.ok, JSON.stringify(reply))
  await until(() => events.some(({ type }) => type !== 'progress'), 'The end', 90_000)
  const seconds = (Date.now() - began) / 1000
  stop()
  const event = events.find(({ type }) => type !== 'progress')
  check(event?.type === 'finished', JSON.stringify(event))
  return { bytes: event.bytes, seconds, events }
}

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
