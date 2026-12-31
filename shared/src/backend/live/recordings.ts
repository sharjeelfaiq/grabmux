import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { descriptionIn } from '@shared/backend/files/about-files'
import { folderExists } from '@shared/backend/files/folders'
import type { Job } from '@shared/backend/downloads/job'

/** Beside a recording: everything that is needed to save it, also after Grabmux was closed. */
const FILE = 'recording.json'

const savedSchema = z.object({
  details: z.object({ id: z.string().min(1), title: z.string().min(1), isLive: z.literal(true) }),
  settings: z.object({ args: z.array(z.string()) }),
  saveFolder: z.string().min(1),
})

/** The addresses of the stream stay out of it, because they are of no use later. The words below it stay. */
export async function noteRecording(folder: string, job: Job): Promise<void> {
  const kept = {
    ...job,
    infoJson: JSON.stringify({ description: descriptionIn(job.infoJson) }),
    details: { ...job.details, formats: [] },
    cover: undefined,
  }
  await writeFile(join(folder, FILE), JSON.stringify(kept))
}

export const isRecording = async (folder: string): Promise<boolean> =>
  (await readRecording(folder)) !== undefined

/** The job of a recording that did not come to its end. */
export async function readRecording(folder: string): Promise<Job | undefined> {
  if (!(await folderExists(folder))) return undefined
  try {
    const job: unknown = JSON.parse(await readFile(join(folder, FILE), 'utf8'))
    return savedSchema.safeParse(job).success ? { ...(job as Job), workFolder: folder } : undefined
  } catch {
    return undefined
  }
}
