import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// docs/in-step.md says which function is in which of the five faces of Grabmux. Whoever adds one has
// to decide about all five.
const read = (file: string) => readFileSync(join(import.meta.dirname, '../..', file), 'utf8')
const page = read('docs/in-step.md')

/** The rows of the table below this heading, without its first line. */
const table = (heading: string) =>
  page
    .split(`## ${heading}\n`)[1]!
    .split('\n## ')[0]!
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map(([, name]) => name!)

const functions = table('What each one offers')
const names = table('Names in the code')
const website = table('What the website names')
const inCode = {
  actions: ['api.ts', 'saved-api.ts', 'text-api.ts', 'programs-api.ts'].flatMap((file) =>
    all(read(`shared/src/${file}`).split(/interface \w+Api\b/)[1]!, /^ {2}(\w+)\(/gm),
  ),
  settings: all(
    read('shared/src/messages/settings.ts')
      .split('settingsSchema = z.object(')[1]!
      .split('\n})')[0]!,
    /^ {2}(\w+):/gm,
  ),
  options: all(
    read('desktop/src/main/terminal/typed.ts').split('const OPTIONS = {')[1]!.split('\n}')[0]!,
    /^ {2}'?([\w-]+)'?:/gm,
  ).map((name) => `--${name}`),
  tools: ['serve-ai.ts', 'find-tools.ts'].flatMap((file) =>
    all(read(`desktop/src/main/ai/${file}`), /registerTool\(\s*'(\w+)'/g),
  ),
}

it('finds what the code has', () => {
  expect(inCode.actions).toContain('startDownload')
  expect(inCode.actions).toContain('getHistory')
  expect(inCode.settings).toContain('saveFolder')
  expect(inCode.options).toContain('--sound-format')
  expect(inCode.tools).toContain('save_video')
})

it('has every action, setting, option and tool once, and nothing that is gone', () => {
  const named = names.flatMap(([, cell]) => all(cell!, /`([^`]+)`/g))
  expect(named.toSorted()).toEqual(Object.values(inCode).flat().toSorted())
})

it('says for each function where it is, or why not', () => {
  const known = functions.map(([, name]) => name)
  expect(new Set(known).size).toBe(known.length)
  const planned = read('website/src/lib/functions.ts')
  for (const [name] of [...names, ...website.map((row) => row.slice(2))]) {
    const ticket = /^planned: (GM-\d+)$/.exec(name!)?.[1]
    if (ticket) expect(planned).toContain(`planned('${ticket}'`)
    else expect(known).toContain(name)
  }
  for (const [, name, ...places] of functions) {
    expect(places, name).toHaveLength(5)
    for (const place of places) {
      expect(place, name).not.toBe('')
      const reason = /^no\b(.*)/.exec(place)?.[1]
      if (reason !== undefined) expect(page, name).toContain(`- **${reason.trim()}**`)
    }
  }
})

it('has every number of the requirements', () => {
  const numbers = new Set(all(read('docs/requirements.md'), /^\| (F\d+) /gm))
  const here = new Set(functions.flatMap(([cell]) => all(cell!, /(F\d+)/g)))
  expect([...numbers].filter((number) => !here.has(number))).toEqual([])
})

it('has everything that the website names, and only what the website may name', () => {
  const folder = 'website/src/content/guides'
  const guides = readdirSync(join(import.meta.dirname, '../..', folder))
    .filter((name) => name.endsWith('.tsx'))
    .flatMap((name) => all(read(`${folder}/${name}`), /^ {4}id: '([\w-]*)'/gm))
    // The first page of the docs has no name of its own.
    .map((id) => id || 'docs')
  const kinds = read('website/src/components/what-it-saves.tsx')
    .split('const KINDS')[1]!
    .split('\n]\n')[0]!
  const first = all(kinds, /^ {4}name: '([^']+)'/gm)
  expect(guides).toContain('subtitles')
  expect(first).toContain('Subtitles')
  const named = (where: string) => website.flatMap((row) => (row[0] === where ? [row[1]] : []))
  expect(named('Docs').toSorted()).toEqual(guides.toSorted())
  expect(named('First page').toSorted()).toEqual(first.toSorted())
  for (const [, , name] of website.filter((row) => !row[2]!.startsWith('planned: '))) {
    expect(functions.find((row) => row[1] === name)?.[6], name).toBe('yes')
  }
})
