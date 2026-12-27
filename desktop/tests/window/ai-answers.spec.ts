import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { aiApp } from './ai-app'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { newProfile } from './launch'
import { type, usedBefore, type TypedCommand } from './typed'

// An AI app always gets an answer. Only yt-dlp and the AI app are replaced.

let programs: string
let profile: string
let folder: string
let command: TypedCommand
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    hangs_00001: { title: 'Endless video', download: 'hang' },
    slowly_0001: { title: 'Slow site', readDelayMs: 40_000 },
  })
})
test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  await usedBefore({ profile, programs }, folder, { aiApps: true })
})
test.afterEach(() => command.kill())

async function connect() {
  const started = type(['mcp'], { profile, programs })
  command = started
  const app = aiApp(started.write, () => started.said.output)
  await app.greet()
  return app
}

test('answers in time about a slow site, and has the details for the next question', async () => {
  test.slow()
  const app = await connect()
  const question = { link: linkOf('slowly_0001') }
  expect(await app.refusal('read_video', question)).toContain('still reading this video')
  const read = await app.call('read_video', question)
  expect(read.structuredContent).toMatchObject({ videos: [{ title: 'Slow site' }] })
})

test('knows what became of its videos after Grabmux ended in the middle', async () => {
  const app = await connect()
  const save = async (id: string) =>
    ((await app.call('save_video', { link: linkOf(id) })).structuredContent as { id: string }).id
  const finished = await save('works_00001')
  await expect
    .poll(async () => (await app.call('saving_progress', { id: finished })).structuredContent)
    .toMatchObject({ state: 'saved' })
  const cutOff = await save('hangs_00001')
  command.kill()
  await command.gone

  const again = await connect()
  const look = async (id: string) => (await again.call('saving_progress', { id })).structuredContent
  expect(await look(finished)).toMatchObject({
    ...{ state: 'saved', files: [expect.stringContaining(folder)] },
  })
  expect(await look(cutOff)).toMatchObject({
    ...{ state: 'not saved', title: 'Endless video', files: [] },
    message: expect.stringContaining('was closed before this was finished'),
  })
})
