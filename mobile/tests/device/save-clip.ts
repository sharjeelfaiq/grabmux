import type { DownloadEvent, Settings } from '@shared/api'
import type { QualityChoice } from '@shared/facts/video/quality'
import type { SubtitleChoice } from '@shared/facts/text/subtitles'
import { startBackend } from '../../src/backend/start-backend'
import { check, until } from './harness'
import { control, useLocalVideo } from './local-video'

/**
 * Reads and saves the clip of the video server with the real backend, and waits until it is saved.
 * `fault` is what goes wrong on the way, in the words of scripts/emulator/video-server.mjs.
 */
export async function saveClip(
  quality: QualityChoice,
  { fault = '', ...how }: Parameters<typeof useLocalVideo>[0] & { fault?: string } = {},
  settings: Partial<Omit<Settings, 'saveFolder'>> = {},
  subtitles?: SubtitleChoice,
) {
  await control(fault)
  const { client } = startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName: `clip-${Date.now()}.db`,
    changePrograms: await useLocalVideo(how),
  })
  await client.setSettings(settings)
  const reply = await client.readDetails('https://youtu.be/localvid_01')
  check(reply.status === 'ok', JSON.stringify(reply))
  const events: DownloadEvent[] = []
  client.onDownloadEvent((event) => void events.push(event))
  const pressedAt = Date.now()
  const started = await client.startDownload({ videoId: 'localvid_01', quality, subtitles })
  console.log(`DEVICE-START ${Date.now() - pressedAt} ms`)
  check(started.ok, JSON.stringify(started))
  await until(() => events.some(({ type }) => type !== 'progress'), 'The end', 90_000)
  const event = events.find(({ type }) => type !== 'progress')
  check(event?.type === 'finished', JSON.stringify(event))
  const [saved] = await client.getHistory()
  check(saved !== undefined, 'The history is empty')
  return { client, event, saved, isOnlyWhole: reply.video.isOnlyWhole }
}
