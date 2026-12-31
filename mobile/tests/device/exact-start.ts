import type { DownloadRequest } from '@shared/backend/downloads/download-video'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import { cutExactly, cutOut } from '@shared/backend/parts/cut-part'
import { probe } from '@shared/backend/engines/probe'
import engine from '../../modules/grabmux-engine'
import { EngineStore } from '../../src/backend/engine-store'
import { check, same, test } from './harness'
import { SERVER } from './local-video'

// The encoder of Android makes the first pictures, and FFmpeg copies the others behind them. The pictures
// themselves are compared in desktop/tests/engine/exact-cut.test.ts.
test('makes only the first pictures of an exact cut again', async () => {
  const workFolder = `${engine.folders().work}/exact-start`
  await engine.makeFolder(workFolder)
  const merged = `${workFolder}/video.mp4`
  await engine.download(`${SERVER}/out-of-order.mp4`, merged, 1e6)
  const logged: string[] = []
  const request = {
    programs: await new EngineStore().prepare(),
    video: { id: 'localvid_01', title: 'Clip', durationSeconds: 16 },
    settings: { args: [], expects: { video: true, audio: true } },
    log: { write: (line: string) => void logged.push(line) },
  } as unknown as DownloadRequest
  const video: MergedVideo = {
    ...{ request, workFolder, merged, parts: [] },
    ...{ isStopped: () => false, onStart: () => undefined },
  }
  const part = { start: 2.825, end: 12.825, isExact: true as const }
  const rough = await cutOut(video, part, `${workFolder}/part.mp4`)
  check(rough, logged.join('\n'))
  const start = Date.now()
  const exact = await cutExactly(rough, part, request)
  console.log(`DEVICE-INFO The exact cut took ${Date.now() - start} ms`)
  check(exact, logged.join('\n'))
  check(exact.merged.endsWith('/exact.mp4'), logged.join('\n'))
  const { packets } = await probe(exact, [
    '-select_streams',
    'V:0',
    '-show_entries',
    'packet=pts_time',
  ])
  same(packets.length, 300, 'The pictures')
  await engine.remove(workFolder)
})
