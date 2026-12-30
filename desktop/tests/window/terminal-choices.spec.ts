import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { newProfile } from './launch'
import { type, usedBefore } from './typed'

// Every choice that docs/terminal.md and --help name for the file. Only yt-dlp is replaced.

let place: { profile: string; programs: string }
let folder: string
test.beforeAll(async () => {
  const programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'Red kites' },
    red: { sample: 'untested.json', title: 'Hills' },
  })
  place = { profile: newProfile(), programs }
  folder = newProfile()
  const preset = { id: 'own', name: 'Lessons', quality: { kind: 'audio', format: 'mp3' } }
  await usedBefore(place, folder, { presets: [preset] })
})

/** What was typed, and the ending of the one file that is new. */
async function savedBy(...args: string[]) {
  const before = readdirSync(folder)
  const { code, errors } = await type(args, place).ended
  const added = readdirSync(folder).filter((name) => !before.includes(name))
  return { code, errors, endings: added.map((name) => name.split('.').at(-1)) }
}

test('saves with a quality, a preset and a format of the sound', async () => {
  test.slow()
  const link = linkOf('works_00001')
  for (const [args, ending] of [
    [['--quality', '1080'], /^(mp4|mkv|webm)$/],
    [['-q', 'plays-anywhere'], /^mp4$/],
    [['--preset', 'lessons'], /^mp3$/],
    [['--sound-format', 'flac'], /^flac$/],
  ] as const) {
    const { code, errors, endings } = await savedBy(link, ...args)
    expect(code, errors).toBe(0)
    expect(endings, args.join(' ')).toEqual([expect.stringMatching(ending)])
  }
})

test('tries a website that nobody tested only when it is told to', async () => {
  const link = 'https://films.example/kites/red'
  expect(await savedBy(link)).toMatchObject({ code: 1, endings: [] })
  const { code, errors, endings } = await savedBy(link, '--untested-site')
  expect(code, errors).toBe(0)
  expect(endings).toHaveLength(1)
})
