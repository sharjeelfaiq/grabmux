import { readFileSync } from 'node:fs'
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
  actions: [
    'api.ts',
    'saved-api.ts',
    'text-api.ts',
    'programs-api.ts',
    'messages/usage/requests.ts',
  ].flatMap((file) =>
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
  for (const [name] of [...names, ...website.map((row) => row.slice(2))]) {
    expect(known).toContain(name)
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
  const guides = ['website/src/app/help/page.tsx', 'website/src/content/new-guides.tsx']
  const help = guides.flatMap((file) => all(read(file), /^ {2,4}id: '([\w-]+)'/gm))
  const saves = read('website/src/app/page.tsx').split('What it saves')[1]!.split('</section>')[0]!
  const first = all(saves, /level=\{3\} name="([^"]+)"/g)
  const named = (where: string) => website.flatMap((row) => (row[0] === where ? [row[1]] : []))
  expect(named('Help').toSorted()).toEqual(help.toSorted())
  expect(named('First page').toSorted()).toEqual(first.toSorted())
  for (const [, , name] of website) {
    expect(functions.find((row) => row[1] === name)?.[6], name).toBe('yes')
  }
})
