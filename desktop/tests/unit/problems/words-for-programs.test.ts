import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { FAILURES } from '@shared/facts/problems/failures'

const top = join(import.meta.dirname, '../../../..')
const read = (...path: string[]) => readFileSync(join(top, ...path), 'utf8')
const code = (folder: string) =>
  readdirSync(join(top, folder))
    .map((file) => read(folder, file))
    .join('\n')
const found = (text: string, ...forms: RegExp[]) =>
  forms.flatMap((form) => [...text.matchAll(form)].map(([, word]) => word!))
const missing = (words: string[], doc: string) =>
  [...new Set(words)].filter((word) => !doc.includes(`\`${word}\``))

const terminal = read('docs/terminal.md')
const ofTerminal = [
  ...Object.keys(FAILURES),
  ...found(
    code('desktop/src/main/outside') + code('desktop/src/main/terminal'),
    /kind: '([\w-]+)',\s*message/g,
    /problem\(\s*'([\w-]+)'/g,
    /problem: '([\w-]+)'/g,
    /fail\(\w+, '([\w-]+)'/g,
  ),
  ...found(read('desktop/command/grabmux.cs'), /Fail\("([\w-]+)"/g),
]

// Scripts and AI apps rely on these words, so none may appear that nobody can read about.
it('explains each word that the terminal gives to programs', () => {
  expect(ofTerminal).toEqual(expect.arrayContaining(['wrong-link', 'notice', 'some-failed']))
  expect(ofTerminal).toEqual(expect.arrayContaining(['not-there', 'wrong-use', 'too-long']))
  expect(missing(ofTerminal, terminal)).toEqual([])
})

it('explains each word that AI apps get', () => {
  // The word is the last thing that a refusal is made of.
  const refusals = code('desktop/src/main/ai')
    .split('new Refusal(')
    .slice(1)
    .flatMap((text) => found(text, /'([a-z]+(?:-[a-z]+)*)',?\s*\)/g).slice(0, 1))
  expect(refusals).toEqual(expect.arrayContaining(['not-allowed', 'still-reading', 'too-often']))
  expect(missing(refusals, terminal + read('docs/ai-apps.md'))).toEqual([])
})
