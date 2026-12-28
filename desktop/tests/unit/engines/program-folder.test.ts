import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import {
  makeProgramFolder,
  removeOldProgramFolders,
} from '../../../src/main/platform/program-folder'

let parent: string
beforeEach(() => {
  parent = mkdtempSync(join(tmpdir(), 'grabmux-programs-'))
})
afterEach(() => rmSync(parent, { recursive: true, force: true }))

it('gives each program its own folder and deletes it with everything inside', async () => {
  const [first, second] = [makeProgramFolder(parent), makeProgramFolder(parent)]
  const folder = first.env['TEMP']!
  expect(first.env['TMP']).toBe(folder)
  expect(second.env['TEMP']).not.toBe(folder)
  mkdirSync(join(folder, '_MEI1'))
  writeFileSync(join(folder, '_MEI1', 'python.dll'), 'x')
  await first.remove()
  expect(existsSync(folder)).toBe(false)
  expect(existsSync(second.env['TEMP']!)).toBe(true)
})

it('lets a program start as usual when no folder can be made', () => {
  const file = join(parent, 'file')
  writeFileSync(file, '')
  expect(makeProgramFolder(file).env).toBe(process.env)
})

it('deletes at the start only what is older than a day', async () => {
  const [old, recent] = [join(parent, 'run-old'), join(parent, 'run-recent')]
  for (const folder of [old, recent]) mkdirSync(folder)
  writeFileSync(join(old, 'python.dll'), 'x')
  const twoDaysAgo = Date.now() / 1000 - 2 * 24 * 60 * 60
  utimesSync(old, twoDaysAgo, twoDaysAgo)
  await removeOldProgramFolders(parent)
  expect(existsSync(old)).toBe(false)
  expect(existsSync(recent)).toBe(true)
  await removeOldProgramFolders(join(parent, 'not-there'))
})
