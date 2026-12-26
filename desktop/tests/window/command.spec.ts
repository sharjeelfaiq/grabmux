import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, join } from 'node:path'
import { expect, test } from '@playwright/test'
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
  const child = spawn(command, args, { env, windowsHide: true })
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
  const alone = join(newProfile(), 'a', 'b', 'grabmux.exe')
  mkdirSync(join(alone, '..'), { recursive: true })
  buildProgram(join(projectRoot, 'command', 'grabmux.cs'), alone)
  const child = spawn(alone, [linkOf('works_00001')], { windowsHide: true })
  let errors = ''
  child.stderr.on('data', (text: Buffer) => (errors += text.toString()))
  expect(await new Promise((done) => child.once('close', done))).toBe(1)
  expect(errors).toContain('was not found beside this command')
})
