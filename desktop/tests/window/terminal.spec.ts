import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine, sampleText } from './fake-engine'
import { listen } from './heard'
import { launchApp, newProfile } from './launch'
import { download, now, openPart, savedTiles, stop } from './screen'
import { openAgain, type, usedBefore, type TypedCommand } from './typed'

// The real window and backend, and what somebody types in a terminal. Only yt-dlp is replaced.

let programs: string
let profile: string
let folder: string
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second\u001b]0;video\u0007 \u202eone' },
    slow_000001: { title: 'Slow video', readDelayMs: 1500 },
    hangs_00001: { title: 'Endless video', download: 'hang' },
    broken_0001: { title: 'Broken video', download: { error: 'ERROR: nobody knows this one' } },
    says_000001: {
      title: 'Kites',
      description: 'They nest in oaks.\u001b[2J\n#kites',
      subtitles: { de: 'Gr\u00fc\u00dfe\u001b[2J' },
      automaticCaptions: { 'en-orig': 'hello there' },
    },
    private_001: { readError: 'ERROR: [youtube] x: Private video. Sign in if you are invited' },
    blocked_001: { readError: sampleText('bot-check.txt') },
  })
})

/** Somebody who has used the window before. */
test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  await usedBefore({ profile, programs }, folder)
})

const run = (...args: string[]): TypedCommand => type(args, { profile, programs })
/** Without what is kept so that the same command can go on where it stopped. */
const videos = () => readdirSync(folder).filter((name) => !name.startsWith('.grabmux-'))
const files = () => readdirSync(folder)

test('saves a video without a window, and the window knows it later', async () => {
  const command = run(linkOf('works_00001'))
  const said = await command.ended
  expect(said).toMatchObject({ code: 0, errors: 'First video\n' })
  const [file, ...others] = said.output.split('\n')
  expect(others).toEqual([''])
  expect(existsSync(file!)).toBe(true)
  expect(files()).toEqual([basename(file!)])
  expect(said.progress.some((line) => line.includes('%'))).toBe(true)
  await command.gone

  const app = await launchApp(profile, [], programs)
  await expect(await savedTiles(await app.firstWindow())).toHaveCount(1)
  await app.close()
})

test('finds words in the saved videos, and changes nothing', async () => {
  const saved = run(linkOf('says_000001'))
  const file = (await saved.ended).output.trim()
  // Grabmux ends only when the text is there too.
  await saved.gone
  const found = await run('--find', 'HELLO there').ended
  expect(found).toMatchObject({ code: 0, errors: '' })
  expect(found.output).toBe(`Kites\n  ${file}\n  0:00  hello there\n`)
  const { output } = await run('--find', 'kite', '--json').ended
  expect(output).toMatch(/^[\x20-\x7e]+\n$/)
  expect(JSON.parse(output)).toEqual({
    ok: true,
    videos: [
      {
        title: 'Kites',
        link: linkOf('says_000001'),
        file,
        isAutomatic: false,
        places: [],
        more: 0,
        below: 'They nest in oaks.[2J #kites',
      },
    ],
  })
  // The words of a stranger cannot command the terminal.
  const below = await run('--find', 'oaks').ended
  expect(below.output).toBe(`Kites\n  ${file}\n  Below it: They nest in oaks.[2J #kites\n`)
  const nothing = await run('--find', 'owl').ended
  expect(nothing).toMatchObject({ code: 0, output: '' })
  expect(nothing.errors).toContain('None of your saved videos')
})

test('saves only the sound into another folder, and answers another program', async () => {
  const other = newProfile()
  const link = linkOf('works_00002')
  const { code, output } = await run(link, '--sound', '--folder', other, '--json').ended
  expect(code).toBe(0)
  // Plain letters only, so that no terminal and no setting of Windows can change them.
  expect(output).toMatch(/^[\x20-\x7e]+\n$/)
  const { ok, videos } = JSON.parse(output) as { ok: boolean; videos: Record<string, unknown>[] }
  expect(ok).toBe(true)
  expect(videos).toEqual([
    {
      title: expect.any(String),
      link,
      file: expect.any(String),
      bytes: expect.any(Number),
      // There is no internet in this test.
      notes: [expect.stringContaining('as cover')],
    },
  ])
  expect(readdirSync(other)).toEqual([basename(videos[0]!['file'] as string)])
  expect(readdirSync(other)[0]).toMatch(/\.m4a$/)
  expect(files()).toEqual([])
})

test('saves a video under another name', async () => {
  const { code, output, errors } = await run(linkOf('works_00001'), '--name', 'Our trip: day 1')
    .ended
  expect({ code, errors }).toEqual({ code: 0, errors: 'Our trip: day 1\n' })
  expect(basename(output.trimEnd())).toMatch(/^Our trip day 1 \[works_00001\]\.\w+$/)
  expect(files()).toEqual([basename(output.trimEnd())])
})

test('saves the links of a text file one after the other, and says what failed', async () => {
  const place = newProfile()
  const other = newProfile()
  const lines = [
    '# My videos',
    linkOf('works_00001'),
    linkOf('private_001'),
    ...['', 'no link\u202e[2J', linkOf('works_00001')],
    linkOf('works_00002'),
  ]
  // As Notepad can write it.
  writeFileSync(join(place, 'links.txt'), `\ufeff${lines.join('\r\n')}`, 'utf16le')
  const file = join(place, 'links.txt')
  const { code, output, errors } = await run('--file', file, '--folder', other).ended
  expect(code).toBe(1)
  expect(
    output
      .trimEnd()
      .split('\n')
      .map((path) => basename(path)),
  ).toEqual(expect.arrayContaining(readdirSync(other)))
  expect(readdirSync(other)).toHaveLength(2)
  expect(errors).toMatch(/^no link \[2J: /m)
  expect(errors).toContain(`${linkOf('private_001')}: `)
  expect(errors).toContain('2 of 4 links were not saved.')

  const answer = await run('--file', file, '--folder', other, '--json').ended
  expect(answer.code).toBe(1)
  expect(answer.output).toMatch(/^[\x20-\x7e]+\n$/)
  expect(JSON.parse(answer.output)).toMatchObject({
    ...{ ok: false, problem: 'some-failed' },
    videos: [{ link: linkOf('works_00001') }, { link: linkOf('works_00002') }],
    failed: [{ problem: 'wrong-link' }, { link: linkOf('private_001'), problem: 'private' }],
  })

  writeFileSync(file, linkOf('works_00001'))
  const good = await run('--file', file, '--folder', other, '--json').ended
  expect(good.code).toBe(0)
  expect(JSON.parse(good.output)).toMatchObject({ ok: true, videos: [{}], failed: [] })
})

test('ends a list at once when the folder is gone, and names all links', async () => {
  const file = join(newProfile(), 'links.txt')
  const links = [linkOf('works_00001'), linkOf('works_00002')]
  writeFileSync(file, links.join('\n'))
  const { code, output } = await run('--file', file, '-f', join(folder, 'missing'), '--json').ended
  expect(code).toBe(1)
  expect(JSON.parse(output)).toMatchObject({
    ...{ ok: false, videos: [], problem: 'folder-missing' },
    failed: links.map((link) => ({ link, problem: 'folder-missing' })),
  })
})

test('refuses a file that is no list of links', async () => {
  const place = newProfile()
  const refused = async (name: string, content?: string) => {
    if (content !== undefined) writeFileSync(join(place, name), content)
    const { code, output, errors } = await run('--file', join(place, name)).ended
    expect({ code, output }).toEqual({ code: 1, output: '' })
    return errors
  }
  expect(await refused('gone.txt')).toContain('could not be read')
  expect(await refused('picture.txt', 'PNG\u0000\u0001')).toContain('not a text')
  expect(await refused('cookies.txt', '# Netscape HTTP Cookie File\nsecret')).not.toContain(
    'secret',
  )
  expect(files()).toEqual([])
})

test('says what a link leads to, and saves nothing', async () => {
  const link = linkOf('works_00002')
  const { code, output, errors } = await run(link, '--info').ended
  expect({ code, errors }).toEqual({ code: 0, errors: '' })
  const [title, , ...qualities] = output.trimEnd().split('\n')
  expect(title).toMatch(/^Second/)
  // A title cannot command the terminal here either.
  for (const sign of ['\u001b', '\u0007', '\u202e']) expect(output).not.toContain(sign)
  expect(qualities[0]).toMatch(/^ {2}\d+p {2}[\d.]+ [KMG]B$/)

  const answer = await run(link, '-i', '--json').ended
  const { ok, videos } = JSON.parse(answer.output) as { ok: boolean; videos: object[] }
  expect(ok).toBe(true)
  expect(videos).toEqual([expect.objectContaining({ seconds: 3, hasPicture: true })])
  const refused = await run(linkOf('private_001'), '--info', '--json').ended
  expect(refused.code).toBe(1)
  expect(JSON.parse(refused.output)).toMatchObject({ ok: false, problem: 'private' })
  expect(files()).toEqual([])
})

test('prints what is said in a video, and saves nothing', async () => {
  const link = linkOf('says_000001')
  const { code, output, errors } = await run(link, '--text').ended
  expect({ code, output }).toEqual({ code: 0, output: 'hello there\n' })
  expect(errors).toContain('can have mistakes')
  const answer = await run(link, '-t', '-l', 'German', '--json').ended
  expect(JSON.parse(answer.output)).toEqual({
    ok: true,
    videos: [
      {
        ...{ title: 'Kites', language: 'German', isAutomatic: false },
        languages: ['German', 'English (automatic)'],
        paragraphs: [{ seconds: 0.5, text: 'Gr\u00fc\u00dfe\u001b[2J' }],
      },
    ],
  })
  expect((await run(link, '-t', '-l', 'de').ended).output).toBe('Gr\u00fc\u00dfe [2J\n')
  const none = await run(linkOf('works_00001'), '--text', '--json').ended
  expect(none.code).toBe(1)
  expect(JSON.parse(none.output)).toMatchObject({ ok: false, problem: 'no-text' })
  expect(files()).toEqual([])
})

test('says why a video was not saved', async () => {
  const failures: [string[], number, RegExp][] = [
    [[linkOf('private_001')], 1, /private/i],
    [[linkOf('broken_0001')], 1, /not saved|could not|went wrong|unknown/i],
    [['https://www.youtube.com/playlist?list=PLabcdefghijklmnop'], 1, /opens a list/],
    [['https://films.example/watch/1'], 1, /another site/],
    [[linkOf('works_00001'), '--folder', join(folder, 'missing')], 1, /was not found/],
    [[linkOf('blocked_001')], 1, /not a bot/],
    // From now on YouTube is not asked again.
    [[linkOf('works_00001')], 1, /has not asked YouTube again/],
  ]
  for (const [args, code, reason] of failures) {
    const command = run(...args)
    const said = await command.ended
    expect(said, args.join(' ')).toMatchObject({ code, output: '' })
    expect(said.errors).toMatch(reason)
    await command.gone
  }
  expect(videos()).toEqual([])
  const { output } = await run(linkOf('works_00001'), '--json').ended
  expect(JSON.parse(output)).toMatchObject({ ok: false, videos: [], problem: 'bot-check' })
})

test('refuses everything that is not one of its own options', async () => {
  for (const args of [
    [],
    ['--exec', 'calc.exe', linkOf('works_00001')],
    [linkOf('works_00001'), '--', '--exec=calc.exe'],
    [linkOf('works_00001'), '--quality', '1080;calc'],
    [linkOf('works_00001'), '--sound', '--quality', 'best'],
    [linkOf('works_00001'), '--preset', 'Nobody'],
    [linkOf('works_00001'), linkOf('works_00002')],
  ]) {
    const { code, output, errors } = await run(...args).ended
    expect({ code, output }, args.join(' ')).toEqual({ code: 2, output: '' })
    expect(errors).toContain('grabmux --help')
  }
  for (const link of [
    '& calc.exe',
    '--config=C:\\bad.txt',
    'file:///C:/Windows/win.ini',
    '"; calc',
  ]) {
    const { code } = await run('--json', '--', link).ended
    expect(code, link).toBe(1)
  }
  expect(files()).toEqual([])
})

test('shows a title that tries to command the terminal as plain text', async () => {
  const { code, errors } = await run(linkOf('works_00002')).ended
  expect(code).toBe(0)
  expect(errors).toBe('Second ]0;video one\n')
})

test('stops within two seconds and leaves nothing behind', async () => {
  for (const how of ['stop', 'leave'] as const) {
    const command = run(linkOf('hangs_00001'))
    await expect.poll(() => command.said.progress.at(-1)).toContain('%')
    expect(files()).toHaveLength(1)
    const before = Date.now()
    command[how]()
    const { code } = await command.ended
    if (how === 'stop') {
      expect(code).toBe(130)
      expect(Date.now() - before).toBeLessThan(2000)
    }
    await command.gone
    expect(files()).toEqual([])
  }
})

test('takes its turn beside the window, which shows what is being saved', async () => {
  const app = await launchApp(profile, [], programs)
  const page = await app.firstWindow()
  const heard = await listen(page)
  await download(page, 'hangs_00001')
  await expect(now(page)).toContainText('Endless video')
  const command = run(linkOf('works_00001'))
  await command.gone
  await expect.poll(() => command.said.progress.at(-1)).toContain('Waiting for another download')
  await stop(page, 'Endless video')
  expect(await command.ended).toMatchObject({ code: 0 })
  await expect(await savedTiles(page)).toHaveCount(1)

  const second = run(linkOf('hangs_00001'))
  await openPart(page, 'Downloading')
  await expect(now(page)).toContainText('Endless video')
  await stop(page, 'Endless video')
  expect(await second.ended).toMatchObject({ code: 1, errors: expect.stringMatching(/stopped/) })
  expect(app.windows()).toHaveLength(1)
  // The terminal says itself what became of both. What the window saves is heard.
  await download(page, 'works_00002')
  await expect.poll(heard).toEqual(['saved'])
  await app.close()
})

test('two terminals share one Grabmux', async () => {
  const command = run(linkOf('slow_000001'))
  await expect.poll(() => command.said.progress.length).toBeGreaterThan(0)
  const second = run(linkOf('works_00001'))
  await second.gone
  expect(await second.ended).toMatchObject({ code: 0 })
  expect(await command.ended).toMatchObject({ code: 0 })
  await command.gone
  expect(videos()).toHaveLength(2)
})

test('a window that the user opens meanwhile stays open', async () => {
  const command = run(linkOf('hangs_00001'))
  await expect.poll(() => command.said.progress.at(-1)).toContain('%')
  await openAgain({ profile, programs })
  command.stop()
  expect(await command.ended).toMatchObject({ code: 130 })
  const isGone = command.gone.then(() => true)
  await new Promise((done) => setTimeout(done, 1500))
  expect(await Promise.race([isGone, Promise.resolve(false)])).toBe(false)
  command.kill()
  await isGone
})

test('asks for the notice in the window first, and explains itself', async () => {
  profile = newProfile()
  const { code, errors } = await run(linkOf('works_00001')).ended
  expect(code).toBe(1)
  expect(errors).toContain('Open Grabmux once')
  const help = await run('--help').ended
  expect(help.code).toBe(0)
  expect(help.output).toContain('--sound-format')
  expect((await run('--version').ended).output).toMatch(/^Grabmux \d+\.\d+\.\d+\n$/)
})
