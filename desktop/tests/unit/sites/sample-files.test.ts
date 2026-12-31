import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// The samples are public, and some began as real answers of a site. So nothing in them may belong to a person:
// no name, no address, nothing that a site gave to one device (GM-529).
const folder = join(import.meta.dirname, '../../samples')
const files = readdirSync(folder).filter((name) => name !== 'README.md')
const textOf = (name: string) => readFileSync(join(folder, name), 'utf8')

/** Every text of a file with the name that it has there. */
function textsIn(value: unknown, key = ''): [key: string, text: string][] {
  if (typeof value === 'string') return [[key, value]]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([name, inside]) =>
    textsIn(inside, Array.isArray(value) ? key : name),
  )
}

const PRIVATE: Record<string, RegExp> = {
  'an e-mail address': /[\w.+-]+@[\w-]+\.[a-z]{2,}/i,
  'the address of a device': /\b(?!127\.0\.0\.1\b)\d{1,3}(\.\d{1,3}){3}\b/,
  'a session': /\b(set-cookie|authorization|bearer|sessionid|sid_tt|c_user|auth_token)\b/i,
  'a long key': /[?&~/][\w-]+=(?=[^&"~/]*[a-z])(?=[^&"~/]*\d)[^&"~/\s]{40,}/i,
}
it.each(Object.entries(PRIVATE))('have not %s', (_, pattern) => {
  expect(files.filter((name) => pattern.test(textOf(name)))).toEqual([])
})

const PEOPLE = /^(uploader|channel|artist|artists|album_artist|creator|creators|composer|author)$/
const MADE_UP = /kite|sample|maker|red fan/i
it('name nobody but made-up people', () => {
  const real = files
    .filter((name) => name.endsWith('.json') && name !== 'errors.json')
    .flatMap((name) =>
      textsIn(JSON.parse(textOf(name))).map(([key, text]) => ({ name, key, text })),
    )
    .filter(({ key, text }) => PEOPLE.test(key) && !MADE_UP.test(text))
  expect(real).toEqual([])
})
