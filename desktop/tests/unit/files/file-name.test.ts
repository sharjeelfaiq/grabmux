import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { safeFileName, safeFolderName } from '@shared/backend/files/file-name'
import { folderInside, moveWithoutOverwriting } from '../../../src/main/platform/saving'

const id = 'aqz-KE-bpKQ'
let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'grabmux-name-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('the folder of a list', () => {
  it.each([
    ['Kites: the best / 2026', 'Kites the best 2026'],
    ['...hidden. ', 'hidden'],
    ['con', '_con'],
    ['???', 'Videos'],
    ['../../Windows', 'Windows'],
  ])('is named after %j', async (name, expected) => {
    expect(safeFolderName(name, dir)).toBe(expected)
    expect(await folderInside(dir, expected)).toBe(join(dir, expected))
    expect(readdirSync(dir)).toEqual([expected])
  })

  it('leaves room for the files in it', () => {
    expect(safeFolderName('k'.repeat(300), dir)).toHaveLength(80)
    expect(safeFolderName('k'.repeat(300), 'D:\\'.padEnd(200, 'x')).length).toBeLessThan(31)
  })

  it('is used again when it is there, and never made without the save folder', async () => {
    const folder = await folderInside(dir, 'Kites')
    writeFileSync(join(folder, 'a.mp4'), 'a')
    await folderInside(dir, 'Kites')
    expect(readdirSync(folder)).toEqual(['a.mp4'])
    await expect(folderInside(join(dir, 'gone'), 'Kites')).rejects.toThrow('ENOENT')
  })
})

describe('safeFileName', () => {
  it.each([
    ['Big Buck Bunny', `Big Buck Bunny [${id}]`],
    ['a/b\\c: "d" <e> |f| g? *h*', `a b c d e f g h [${id}]`],
    ['Ends with dots...', `Ends with dots [${id}]`],
    ['CON.fig', `_CON.fig [${id}]`],
    ['\u65e5\u672c\u8a9e \u00e9', `\u65e5\u672c\u8a9e \u00e9 [${id}]`],
    ['???', id],
    ['line\nbreak\u0000', `line break [${id}]`],
  ])('turns %j into a name Windows accepts', (title, expected) => {
    const name = safeFileName(title, id, dir)
    expect(name).toBe(expected)
    writeFileSync(join(dir, `${name}.mkv`), '')
    expect(readdirSync(dir)).toEqual([`${name}.mkv`])
  })

  it('shortens long titles to fit the folder without splitting a character', () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'
    const name = safeFileName(family.repeat(100), id, dir)
    expect(name.length).toBeLessThanOrEqual(200)
    expect(name.replaceAll(family, '')).toBe(` [${id}]`)
    const deep = `C:\\${'x'.repeat(200)}`
    expect(join(deep, safeFileName('t'.repeat(300), id, deep)).length).toBeLessThan(255)
  })

  it.each([
    ['a family', '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'],
    ['a flag', '\u{1F1F5}\u{1F1F0}'],
    ['a coloured hand', '\u{1F44D}\u{1F3FD}'],
    ['a heart', '\u2764\uFE0F'],
    ['a letter with an accent', 'x\u0301'],
    ['an Urdu letter with a vowel sign', '\u0628\u0650'],
  ])('keeps %s whole also without a Segmenter, as on Android', (_name, character) => {
    vi.stubGlobal('Intl', {})
    const name = safeFileName(character.repeat(200), id, dir)
    vi.unstubAllGlobals()
    expect(name.length).toBeGreaterThan(170)
    expect(name.replaceAll(character, '')).toBe(` [${id}]`)
  })
})

describe('moveWithoutOverwriting', () => {
  it('keeps existing files and picks the next free name', async () => {
    writeFileSync(join(dir, 'a.mkv'), 'old')
    const sources = ['1', '2', '3'].map((text) => {
      writeFileSync(join(dir, `source${text}`), text)
      return join(dir, `source${text}`)
    })
    const files = await Promise.all(
      sources.map((source) => moveWithoutOverwriting(source, dir, 'a', '.mkv')),
    )
    expect(readFileSync(join(dir, 'a.mkv'), 'utf8')).toBe('old')
    expect(files.map((file) => readFileSync(file, 'utf8'))).toEqual(['1', '2', '3'])
    expect(readdirSync(dir).sort()).toEqual(['a (2).mkv', 'a (3).mkv', 'a (4).mkv', 'a.mkv'])
  })

  it('leaves no empty file behind when the move fails', async () => {
    await expect(moveWithoutOverwriting(join(dir, 'none'), dir, 'a', '.mkv')).rejects.toThrow()
    expect(readdirSync(dir)).toEqual([])
  })
})
