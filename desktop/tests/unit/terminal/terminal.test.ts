import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { FIRST_PRESETS } from '@shared/facts/video/preset'
import { terminalIn } from '../../../src/main/terminal/connection'
import { plain, toJson } from '../../../src/main/outside/plain'
import { HELP, readTyped } from '../../../src/main/terminal/typed'

const link = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
const id = '0123456789abcdef0123456789abcdef'
const read = (...args: string[]) =>
  readTyped({ args, folder: resolve('/videos'), isWatched: true }, FIRST_PRESETS)
const wishOf = (...args: string[]) => {
  const command = read(link, ...args)
  return command.name === 'save' ? command.wish : command
}

it('finds the terminal only among its own arguments', () => {
  expect(terminalIn(['Grabmux.exe', `--terminal=${id}`])).toBe(id)
  for (const args of [
    ['Grabmux.exe', '--', `--terminal=${id}`],
    ['Grabmux.exe', '--', `grabmux://video/x --terminal=${id}`],
    ['Grabmux.exe', '--terminal=..\\..\\other'],
    ['Grabmux.exe', `--terminal=${id}0`],
  ])
    expect(terminalIn(args)).toBeUndefined()
})

it('reads the options', () => {
  expect(wishOf()).toEqual({ link, mayTryUntested: false })
  expect(wishOf('--untested-site')).toMatchObject({ mayTryUntested: true })
  expect(wishOf('-q', 'best')).toMatchObject({ quality: { kind: 'best' } })
  expect(wishOf('--quality=1080p')).toMatchObject({
    quality: { kind: 'resolution', resolution: 1080 },
  })
  expect(wishOf('-q', 'plays-anywhere')).toMatchObject({ quality: { kind: 'compatible' } })
  expect(wishOf('-s')).toMatchObject({ quality: { kind: 'audio' } })
  expect(wishOf('--sound-format', 'MP3')).toMatchObject({
    quality: { kind: 'audio', format: 'mp3' },
  })
  expect(wishOf('-p', ' music')).toMatchObject({ preset: 'music' })
  expect(wishOf('-f', 'here')).toMatchObject({ folder: resolve('/videos/here') })
  expect(wishOf('-n', ' Red kites ')).toMatchObject({ name: 'Red kites' })
  expect(read(link, '--json')).toMatchObject({ name: 'save', isJson: true })
  expect(read(link, '--timeout', '600')).toMatchObject({ name: 'save' })
  expect(read('--help', '--json')).toEqual({ name: 'help' })
  expect(read('-v')).toEqual({ name: 'version' })
  expect(read(link, '-i')).toEqual({ name: 'info', link, mayTryUntested: false, isJson: false })
  expect(read(link, '-t', '-l', 'de', '--json')).toEqual({
    ...{ name: 'text', link, language: 'de', mayTryUntested: false, isJson: true },
  })
})

it('takes words to find in the saved videos, and nothing else with them', () => {
  expect(read('--find', ' red  kites ')).toEqual({
    name: 'find',
    words: 'red kites',
    isJson: false,
  })
  expect(read('--find', '"red kites"', '--json')).toMatchObject({
    words: '"red kites"',
    isJson: true,
  })
  for (const args of [[link], ['kites'], ['-q', 'best'], ['--info']]) {
    expect(read('--find', 'red', ...args)).toMatchObject({
      name: 'wrong',
      message: expect.stringContaining('needs only the words') as string,
    })
  }
  for (const words of ['', '  ', link, 'k'.repeat(201)]) {
    expect(read('--find', words)).toMatchObject({ name: 'wrong' })
  }
})

it('takes the links of a file, with what holds for each video', () => {
  expect(read('--file', 'links.txt', '--sound', '-f', 'music')).toEqual({
    name: 'save-list',
    file: resolve('/videos/links.txt'),
    wish: { mayTryUntested: false, folder: resolve('/videos/music'), quality: { kind: 'audio' } },
    isJson: false,
  })
  for (const args of [[link], ['--name', 'Mine'], ['--info'], ['--text'], ['--language', 'en']]) {
    expect(read('--file', 'links.txt', ...args)).toMatchObject({ name: 'wrong' })
  }
})

it('explains what is wrong', () => {
  const wrong = (...args: string[]) => {
    const command = read(...args)
    return command.name === 'wrong' ? command.message : command
  }
  expect(wrong()).toContain('link of a video is missing')
  expect(wrong(link, link)).toContain('quotation marks')
  expect(wrong(link, '--format', 'best')).toMatch(/^Unknown option '--format'\.$/)
  expect(wrong(link, '--timeout', '0')).toContain('number of seconds')
  expect(wrong(link, '--timeout=soon')).toContain('number of seconds')
  expect(wrong(link, '-q', '0')).toContain('Unknown quality "0"')
  expect(wrong(link, '--sound-format', 'exe')).toContain('m4a, mp3')
  expect(wrong(link, '-p', 'x')).toContain('"Best video", "Music", "Small file"')
  expect(wrong(link, '-s', '-p', 'Music')).toContain('Use only one of')
  expect(wrong(link, '--name', ' ')).toContain('--name needs a name with up to 300 characters')
  expect(wrong(link, '--name', 'k'.repeat(301))).toContain('up to 300 characters')
  expect(wrong(link, '--info', '-q', 'best')).toContain('saves nothing')
  expect(wrong(link, '--info', '-n', 'Kites')).toContain('saves nothing')
  expect(wrong(link, '--text', '-f', 'here')).toContain('--text saves nothing')
  expect(wrong(link, '--text', '--info')).toContain('Use only one of')
  expect(wrong(link, '--language', 'de')).toContain('belongs to --text')
  expect(read('--json', '--nothing')).toMatchObject({ name: 'wrong', isJson: true })
})

it('names every option in the help', () => {
  const options = [
    'quality',
    'sound',
    'sound-format',
    'preset',
    'folder',
    'name',
    'info',
    'text',
    'language',
    'find',
    'untested-site',
    'json',
  ]
  for (const name of [...options, 'help', 'version']) expect(HELP).toContain(`--${name}`)
  expect(Math.max(...HELP.split('\n').map((line) => line.length))).toBeLessThanOrEqual(100)
})

it('takes commands for the terminal out of a text', () => {
  expect(plain('A\u001b[31m red\r\nline \u009b2J \u202egnp')).toBe('A [31m red line 2J gnp')
  expect(plain('Vid\u00e9o \u65e5\u672c \ud83c\udf89')).toBe('Vid\u00e9o \u65e5\u672c \ud83c\udf89')
})

it('writes answers that keep every letter in plain ones', () => {
  const value = { title: 'Vid\u00e9o \ud83c\udf89 \u009b "x"\n' }
  expect(toJson(value)).toMatch(/^[\x20-\x7e]+$/)
  expect(JSON.parse(toJson(value))).toEqual(value)
})
