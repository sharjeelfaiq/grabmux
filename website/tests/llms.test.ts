import { expect, test } from 'vitest'
import { llmsOf } from '@/lib/llms'

const page = (path: string, title: string, description: string) => ({
  address: `https://grabmux.app${path}`,
  html: `<title>${title}</title><meta name="description" content="${description}"/>`,
})

test('the file for AI tools has the words of the pages, and leaves out single messages', () => {
  const pages = [
    page('', 'Grabmux', 'Saves &quot;public&quot; videos.'),
    page('/help', 'Help &amp; messages', 'What you&#x27;ll need.'),
    page('/help/private', 'A private video', 'It cannot be saved.'),
  ]
  expect(llmsOf(pages, 'https://example.com/project')).toBe(`# Grabmux

> Saves "public" videos.

## Pages

- [Grabmux](https://grabmux.app): Saves "public" videos.
- [Help & messages](https://grabmux.app/help): What you'll need.

## Project

- [Grabmux on GitHub](https://example.com/project): The source code, every version, and the public list of problems.
`)
  expect(() => llmsOf([page('', '', 'No title')], '')).toThrow('has no title')
  expect(() => llmsOf([], '')).toThrow('no start page')
})
