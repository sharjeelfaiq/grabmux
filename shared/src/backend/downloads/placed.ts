import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import { qualityChoiceSchema } from '@shared/quality'
import type { BackendOptions } from '../options'
import type { Job } from './job'

/** A finished file that is in the save folder, but not in the history yet. */
export const placedSchema = z.object({
  file: z.string(),
  folder: z.string(),
  video: z.object({
    id: z.string(),
    title: z.string(),
    durationSeconds: z.number().nullable(),
  }),
  quality: qualityChoiceSchema,
})

type Around = Pick<BackendOptions, 'settings' | 'history' | 'unfinished' | 'queue'>

/** Called at once when the file has its place, because Grabmux may be ended at any moment. */
export function notePlaced({ settings }: Around, job: Job, folder: string, file: string): void {
  const { id, title, durationSeconds } = job.details
  settings.placed = { file, folder, video: { id, title, durationSeconds }, quality: job.quality }
}

/** Finishes what Grabmux could not do any more. Otherwise the video would be saved a second time. */
export function listPlaced({ settings, history, unfinished, queue }: Around): void {
  const { placed } = settings
  if (!placed) return
  const { file, folder, video, quality } = placed
  if (!history.list().some((one) => one.file === file)) history.add(video, quality, file)
  unfinished.forget(folder)
  const item = queue
    .list()
    .find(
      (one) =>
        one.state === 'running' &&
        one.videoId === video.id &&
        isDeepStrictEqual(one.quality, quality),
    )
  if (item) queue.setState(item.id, 'done')
  settings.placed = null
}
