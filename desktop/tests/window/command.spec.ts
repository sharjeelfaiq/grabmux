import { execFileSync, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { buildClaudeFile } from '../../scripts/claude-file'
import { buildProgram } from '../../scripts/csharp'
import { aiApp } from './ai-app'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile, NO_INTERNET, projectRoot } from './launch'
import { savedTiles } from './screen'
import { usedBefore } from './typed'

// The real grabmux.exe with the real window and backend. Only yt-dlp is replaced.
test.skip(process.platform !== 'win32', 'grabmux.exe is a program for Windows')

const electronPath = createRequire(import.meta.url)('electron') as string
const place = newProfile()
const command = join(place, 'resources', 'command', 'grabmux.exe')
const pressCtrlC = join(place, 'ctrl-c.exe')
let env: Record<string, string>
let profile: string
let programs: string
let folder: string

test.beforeAll(() => {
  mkdirSync(join(place, 'resources', 'command'), { recursive: true })
  buildProgram(join(projectRoot, 'command', 'grabmux.cs'), command)
  buildProgram(join(import.meta.dirname, 'stand-in.cs'), join(place, 'Grabmux.exe'))
  buildProgram(join(import.meta.dirname, 'ctrl-c.cs'), pressCtrlC)
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'Vid\u00e9o \u0627\u0631\u062f\u0648 \u65e5\u672c' },
    works_00002: { title: 'Second video' },
    hangs_00001: { title: 'Endless video', download: 'hang' },
  })
})
test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  env = {
    ...(process.env as Record<string, string>),
    GRABMUX_TEST_PROGRAMS: programs,
    GRABMUX_TEST_APP: electronPath,
    GRABMUX_TEST_OPTIONS: [projectRoot, `--user-data-dir=${profile}`, NO_INTERNET]
      .map((option) => `"${option}"`)
      .join(' '),
  }
  await usedBefore({ profile, programs }, folder)
})

function start(...args: string[]) {
  // It gets a terminal of its own that nobody sees.
  return started(spawn(command, args, { env, windowsHide: true }))
}

function started(child: ChildProcessWithoutNullStreams) {
  const said = { output: '', errors: '' }
  child.stdout.setEncoding('utf8').on('data', (text: string) => (said.output += text))
  child.stderr.setEncoding('utf8').on('data', (text: string) => (said.errors += text))
  // Only when nobody holds its output open any more, also not the Grabmux that it started.
  const ended = new Promise<number | null>((done) => child.once('close', done))
  return { pid: child.pid!, said, ended, input: child.stdin }
}

test('saves a video and prints the path of its file', async () => {
  const { said, ended } = start(linkOf('works_00001'))
  expect(await ended, said.errors).toBe(0)
  const file = said.output.trimEnd()
  expect(existsSync(file)).toBe(true)
  expect(readdirSync(folder)).toEqual([basename(file)])

  const app = await launchApp(profile, [], programs)
  await expect(await savedTiles(await app.firstWindow())).toHaveCount(1)
  await app.close()
})

test('passes on harmful links as plain text', async () => {
  const mark = join(folder, 'harmed.txt')
  for (const [link, code] of [
    [`" & echo harmed > "${mark}`, 1],
    [`https://www.youtube.com/watch?v=works_00001" --terminal=x & echo harmed > ${mark}`, 1],
    ['%SystemRoot%\\win.ini', 1],
    ['$(calc)', 1],
    ['--terminal=00000000000000000000000000000000', 2],
  ] as const) {
    const { said, ended } = start(link)
    expect(await ended, link).toBe(code)
    expect(said.output).toBe('')
  }
  expect(readdirSync(folder)).toEqual([])
})

test('Ctrl+C stops the download within two seconds and cleans up', async () => {
  const { pid, said, ended } = start(linkOf('hangs_00001'))
  await expect.poll(() => said.errors).toContain('Endless video')
  await expect.poll(() => readdirSync(folder)).toHaveLength(1)
  execFileSync(pressCtrlC, [`${pid}`])
  const before = Date.now()
  expect(await ended).toBe(130)
  expect(Date.now() - before).toBeLessThan(2500)
  await expect.poll(() => readdirSync(folder)).toEqual([])
})

test('answers an AI app, also after Grabmux was closed', async () => {
  await usedBefore({ profile, programs }, folder, { aiApps: true })
  const app = await launchApp(profile, [], programs)
  await app.firstWindow()
  const { said, ended, input } = start('mcp')
  const ai = aiApp(
    (line) => void input.write(`${line}\n`),
    () => said.output,
  )
  expect(await ai.greet()).toMatchObject({ serverInfo: { name: 'grabmux' } })
  const read = () => ai.call('read_video', { link: linkOf('works_00001') })
  expect(await read()).toMatchObject({ structuredContent: { videos: [{ seconds: 3 }] } })
  await app.close()
  // The AI app does not notice it, and Grabmux starts again without a window.
  const { structuredContent } = await read()
  expect(structuredContent).toMatchObject({
    videos: [{ title: 'Vid\u00e9o \u0627\u0631\u062f\u0648 \u65e5\u672c' }],
  })
  input.end()
  expect(await ended, said.errors).toBe(0)
})

test('says so when Grabmux is not there', async () => {
  const { alone, installed, from } = fromClaudeFile()
  const run = (...args: string[]) => started(spawn(alone, args, { env: from, windowsHide: true }))
  const { said, ended } = run(linkOf('works_00001'))
  expect(await ended).toBe(1)
  expect(said.errors).toContain('was not found on this PC')
  expect(said.output).toBe('')
  const forPrograms = run('x', '--json')
  expect(await forPrograms.ended).toBe(1)
  expect(oneLine(forPrograms.said.output)).toMatchObject({
    ...{ ok: false, videos: [], problem: 'not-there' },
  })

  // Older versions do not have the command.
  mkdirSync(installed, { recursive: true })
  writeFileSync(join(installed, 'Grabmux.exe'), '')
  const old = run('x', '--json')
  expect(await old.ended).toBe(1)
  expect(oneLine(old.said.output)).toMatchObject({ ok: false, problem: 'too-old' })
  const { said: heard, ended: gone, input } = run('mcp')
  const ai = aiApp(
    (line) => void input.write(`${line}\n`),
    () => heard.output,
  )
  const { error } = await ai.ask('initialize')
  expect(error?.message).toContain('too old')
  input.end()
  expect(await gone).toBe(0)
})

/** What Claude Desktop unpacks, and where it looks for Grabmux. */
function fromClaudeFile() {
  const folder = newProfile()
  const file = join(folder, 'Grabmux.mcpb')
  buildClaudeFile(command, file, '1.2.3')
  const unpacked = join(folder, 'unpacked')
  mkdirSync(unpacked)
  execFileSync(join(process.env['SystemRoot']!, 'System32', 'tar.exe'), [
    '-xf',
    file,
    '-C',
    unpacked,
  ])
  const manifest = JSON.parse(readFileSync(join(unpacked, 'manifest.json'), 'utf8')) as {
    version: string
    server: { mcp_config: { command: string; args: string[] } }
  }
  expect(manifest).toMatchObject({ version: '1.2.3', server: { mcp_config: { args: ['mcp'] } } })
  const alone = manifest.server.mcp_config.command.replace('${__dirname}', unpacked)
  const local = join(folder, 'local')
  return {
    alone,
    installed: join(local, 'Programs', 'grabmux'),
    from: { ...env, LOCALAPPDATA: local },
  }
}

test('works from the setup file for Claude with the Grabmux that is installed', async () => {
  await usedBefore({ profile, programs }, folder, { aiApps: true })
  const { alone, installed, from } = fromClaudeFile()
  cpSync(place, installed, { recursive: true })
  const { said, ended, input } = started(spawn(alone, ['mcp'], { env: from, windowsHide: true }))
  const ai = aiApp(
    (line) => void input.write(`${line}\n`),
    () => said.output,
  )
  expect(await ai.greet()).toMatchObject({ serverInfo: { name: 'grabmux' } })
  const { structuredContent } = await ai.call('read_video', { link: linkOf('works_00001') })
  expect(structuredContent).toMatchObject({ videos: [{ seconds: 3 }] })
  input.end()
  expect(await ended, said.errors).toBe(0)
})

/** Whatever happens, a program reads exactly one line. */
function oneLine(output: string): unknown {
  expect(output.trimEnd().split('\n')).toHaveLength(1)
  return JSON.parse(output)
}

test('says at once when the settings cannot be opened', async () => {
  writeFileSync(join(profile, 'grabmux.db'), 'No database at all. '.repeat(500))
  const before = Date.now()
  const { said, ended } = start(linkOf('works_00001'), '--json')
  expect(await ended).toBe(1)
  expect(Date.now() - before).toBeLessThan(10_000)
  expect(oneLine(said.output)).toMatchObject({
    ...{ ok: false, problem: 'cannot-start' },
    message: expect.stringMatching(/^Open Grabmux, and it asks how to go on\. .*damaged/),
  })
  // An AI app hears the same as its answer.
  const { said: heard, ended: gone, input } = start('mcp')
  const ai = aiApp(
    (line) => void input.write(`${line}\n`),
    () => heard.output,
  )
  expect(await ai.refusal('read_video', { link: linkOf('works_00001') })).toContain('is damaged')
  input.end()
  expect(await gone).toBe(0)
})

test('stops when the time of a script is over, and cleans up', async () => {
  const { said, ended } = start(linkOf('hangs_00001'), '--json', '--timeout', '8')
  expect(await ended).toBe(1)
  expect(oneLine(said.output)).toMatchObject({ ok: false, problem: 'too-long', videos: [] })
  await expect.poll(() => readdirSync(folder)).toEqual([])
})

test('says so when Grabmux ends in the middle', async () => {
  const app = await launchApp(profile, [], programs)
  await app.firstWindow()
  const { said, ended } = start(linkOf('hangs_00001'), '--json')
  await expect.poll(() => said.errors).toContain('Endless video')
  const { said: heard, ended: gone, input } = start('mcp')
  const ai = aiApp(
    (line) => void input.write(`${line}\n`),
    () => heard.output,
  )
  await ai.greet()
  process.kill(await app.evaluate(() => process.pid), 'SIGKILL')
  expect(await ended).toBe(1)
  expect(oneLine(said.output)).toMatchObject({ ok: false, problem: 'closed' })
  input.end()
  expect(await gone).toBe(0)
})

test('answers three terminals at once beside the open window', async () => {
  const app = await launchApp(profile, [], programs)
  await app.firstWindow()
  const all = [
    start(linkOf('works_00001'), '--json'),
    start(linkOf('works_00002'), '--json'),
    start(linkOf('works_00001'), '--info', '--json'),
  ]
  expect(await Promise.all(all.map(({ ended }) => ended))).toEqual([0, 0, 0])
  for (const { said } of all) expect(oneLine(said.output)).toMatchObject({ ok: true })
  expect(readdirSync(folder)).toHaveLength(2)
  await app.close()
})
