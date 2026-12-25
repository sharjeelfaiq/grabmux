import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { Settings } from '@shared/api'
import type { QualityChoice } from '@shared/quality'
import { prepareJob } from '@shared/backend/downloads/prepare-job'
import { sampleDetails } from './samples'

let saveFolder: string
beforeEach(() => (saveFolder = mkdtempSync(join(tmpdir(), 'grabmux-job-'))))
afterEach(() => rmSync(saveFolder, { recursive: true, force: true }))

const picture = { kind: 'compatible' } as const
const sound = { kind: 'audio' } as const

const chapters = [{ title: 'Start', startSeconds: 0, endSeconds: 9 }]

async function prepare(changes: Partial<Settings>, quality: QualityChoice = sound) {
  const options = {
    settings: { get: () => ({ saveFolder, ...changes }) },
    unfinished: { find: () => undefined },
    ownFolders: [],
  } as unknown as Parameters<typeof prepareJob>[0]
  const details = { ...sampleDetails('4k'), publishedOn: '2026-12-25', chapters }
  const known = { details, infoJson: '{}', readAt: 0 }
  const prepared = await prepareJob(options, known, { quality })
  if (!prepared.ok) throw new Error(JSON.stringify(prepared.reply))
  return prepared.job
}

it('takes the details of the video for the file, with its plain link', async () => {
  expect((await prepare({ fileDetails: true })).fileDetails).toEqual({
    title: 'Sample 4K film: part 1/2',
    channel: 'Sample channel',
    publishedOn: '2026-12-25',
    link: 'https://www.youtube.com/watch?v=sample4k_01',
  })
})

it('takes none when the user turned that off', async () => {
  expect((await prepare({ fileDetails: false })).fileDetails).toBeUndefined()
})

it('adds a cover to sound and to videos as the user wants', async () => {
  const cover = async (changes: Partial<Settings>, quality: QualityChoice) =>
    (await prepare(changes, quality)).cover?.isSquare
  const usual = { soundCover: 'whole', videoCover: false } as const
  expect(await cover(usual, sound)).toBe(false)
  expect(await cover(usual, picture)).toBeUndefined()
  expect(await cover({ soundCover: 'square', videoCover: true }, sound)).toBe(true)
  // Only sound files are cut.
  expect(await cover({ soundCover: 'square', videoCover: true }, picture)).toBe(false)
  expect(await cover({ soundCover: 'none', videoCover: false }, sound)).toBeUndefined()
})

it('writes chapters unless the user turned that off', async () => {
  expect((await prepare({ chapters: true })).chapters).toEqual(chapters)
  expect((await prepare({ chapters: false })).chapters).toBeUndefined()
})
