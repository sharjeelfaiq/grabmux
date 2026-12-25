import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { prepareJob } from '@shared/backend/downloads/prepare-job'
import { sampleDetails } from './samples'

let saveFolder: string
beforeEach(() => (saveFolder = mkdtempSync(join(tmpdir(), 'grabmux-job-'))))
afterEach(() => rmSync(saveFolder, { recursive: true, force: true }))

async function prepare(fileDetails: boolean) {
  const options = {
    settings: { get: () => ({ saveFolder, fileDetails }) },
    unfinished: { find: () => undefined },
    ownFolders: [],
  } as unknown as Parameters<typeof prepareJob>[0]
  const details = { ...sampleDetails('4k'), publishedOn: '2026-12-25' }
  const video = { details, infoJson: '{}', readAt: 0 }
  const prepared = await prepareJob(options, video, { quality: { kind: 'audio' } })
  if (!prepared.ok) throw new Error(JSON.stringify(prepared.reply))
  return prepared.job
}

it('takes the details of the video for the file, with its plain link', async () => {
  expect((await prepare(true)).fileDetails).toEqual({
    title: 'Sample 4K film: part 1/2',
    channel: 'Sample channel',
    publishedOn: '2026-12-25',
    link: 'https://www.youtube.com/watch?v=sample4k_01',
  })
})

it('takes none when the user turned that off', async () => {
  expect((await prepare(false)).fileDetails).toBeUndefined()
})
