import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { FUNCTION_GROUPS, type AppFunction } from '@shared/facts/app/function-parts'
import { FUNCTIONS } from '@shared/facts/app/functions'

const top = join(import.meta.dirname, '../../..')
const read = (file: string) => readFileSync(join(top, file), 'utf8')
const functions = Object.entries<AppFunction>(FUNCTIONS)
const PLACES = ['windows', 'phone'] as const

/** The functions of docs/in-step.md, each with whether Windows and the phone have it. */
const inStep = read('docs/in-step.md')
  .split('## What each one offers\n')[1]!
  .split('\n## ')[0]!
  .split('\n')
  .filter((line) => line.startsWith('|'))
  .slice(2)
  .map((line) => line.split('|').map((cell) => cell.trim()))
  .map(([, , name, windows, phone]) => ({
    name: name!,
    windows: windows === 'yes',
    phone: phone === 'yes',
  }))

/** All code of a folder that draws or names something. */
const codeOf = (folder: string): string =>
  readdirSync(join(top, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !/functions?-(start|after|parts)/.test(file))
    .map((file) => read(`${folder}/${file}`))
    .join('\n')
const shared = ['ui', 'facts', 'messages']
  .map((folder) => codeOf(`shared/src/${folder}`))
  .join('\n')
const code = {
  windows: shared + codeOf('desktop/src/renderer/src'),
  phone: shared + codeOf('mobile/src'),
}
/** Said by Android or the website, or put together from several words. */
const ELSEWHERE = ['Share', 'Open in Grabmux', 'Send to phone', 'Send to PC']

it('has an entry for each function of docs/in-step.md, and none for others', () => {
  const covered = new Set(functions.flatMap(([, { covers }]) => covers))
  expect(inStep.map(({ name }) => name).filter((name) => !covered.has(name))).toEqual([])
  const known = new Set(inStep.map(({ name }) => name))
  expect([...covered].filter((name) => !known.has(name))).toEqual([])
})

it('says for each app that has a function where it is and since when', () => {
  for (const { name, ...has } of inStep) {
    const entries = functions.filter(([, { covers }]) => covers.includes(name))
    for (const app of PLACES) {
      expect(
        entries.some(([, entry]) => entry[app] !== undefined),
        `${name}, ${app}`,
      ).toBe(has[app])
    }
  }
  for (const [id, entry] of functions) {
    for (const app of PLACES) if (entry[app]) expect(entry[app].since, id).toMatch(/^\d+\.\d+\.0$/)
  }
})

it('has a clear name and one short sentence for each', () => {
  const names = functions.map(([, { name }]) => name)
  expect(new Set(names).size).toBe(names.length)
  for (const [id, { name, text, group }] of functions) {
    expect(name, id).toMatch(/^[A-Z].{2,31}$/)
    expect(text, id).toMatch(/^[A-Z][^.!?]{10,75}\.$/)
    expect(Object.keys(FUNCTION_GROUPS), id).toContain(group)
  }
})

it('names each place as the app does', () => {
  const isShown = (app: (typeof PLACES)[number], step: string) => {
    const words = step.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // In quotes, or alone between two tags or on a line of its own.
    return new RegExp(`['"\`]${words}['"\`:]|>\\s*${words}\\s*<`).test(code[app])
  }
  const wrong = functions.flatMap(([id, entry]) =>
    PLACES.flatMap((app) =>
      (entry[app]?.steps ?? []).flatMap((step) => {
        const isFromHere = functions.some(
          ([one, { name }]) => step === name && code[app].includes(`FUNCTIONS.${one}.name`),
        )
        const isFine = isFromHere || ELSEWHERE.includes(step) || isShown(app, step)
        return isFine ? [] : [`${id}, ${app}: ${step}`]
      }),
    ),
  )
  expect(wrong).toEqual([])
})
