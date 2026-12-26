import type { ElectronApplication } from '@playwright/test'
import type { DetailsReply, StartReply, Video } from '../../../shared/src/api'

export const sampleVideo: Video = {
  id: 'sample_0001',
  title: 'A sample video',
  channel: 'Sample channel',
  durationSeconds: 635,
  hasPicture: true,
  thumbnailUrl:
    'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/%3E',
  qualities: [
    { resolution: 2160, label: '2160p', estimatedBytes: 640 * 1024 ** 2 },
    { resolution: 1080, label: '1080p', estimatedBytes: 190 * 1024 ** 2 },
    { resolution: 360, label: '360p', estimatedBytes: null },
  ],
  isPartlyProtected: false,
  heldBack: null,
  chapters: [],
  compatible: { resolution: 1080, label: '1080p', estimatedBytes: 260 * 1024 ** 2 },
  audio: { estimatedBytes: 10 * 1024 ** 2 },
  audioM4a: { estimatedBytes: 12 * 1024 ** 2 },
  subtitles: [],
}

export const linkOf = (id: string) => `https://www.youtube.com/watch?v=${id}`

/** Answers "read this link" with sample data, so that YouTube is never contacted. */
export async function fakeDetails(
  app: ElectronApplication,
  answers: Record<string, { reply: DetailsReply; delay?: number }>,
): Promise<void> {
  await app.evaluate(({ ipcMain }, answers) => {
    const counter = globalThis as { reads?: number }
    counter.reads = 0
    ipcMain.removeHandler('video:details')
    ipcMain.handle('video:details', async (_event, { text }: { text: string }) => {
      counter.reads!++
      const answer = Object.entries(answers).find(([id]) => text.includes(id))?.[1]
      if (!answer) throw new Error(`No sample answer for ${text}`)
      await new Promise((done) => setTimeout(done, answer.delay ?? 0))
      return answer.reply
    })
  }, answers)
}

/** How often a video was read since fakeDetails was called. */
export const readCount = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as { reads?: number }).reads)

/** Answers "start a download" with the given replies and keeps what the page asked for. */
export async function fakeStart(app: ElectronApplication, reply: StartReply): Promise<void> {
  await app.evaluate(({ ipcMain }, reply) => {
    const record = globalThis as { started?: unknown[] }
    record.started = []
    ipcMain.removeHandler('download:start')
    ipcMain.handle('download:start', (_event, input) => {
      record.started!.push(input)
      return reply
    })
  }, reply)
}

export const startedDownloads = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as { started?: unknown[] }).started)
