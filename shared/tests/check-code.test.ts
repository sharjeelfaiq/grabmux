import { expect, it } from 'vitest'
import { findDoubles, findUnused, findUnusedMembers, parse } from '../scripts/code-rules'
import { findUnsent } from '../scripts/message-rules'

const files = (texts: Record<string, string>) =>
  Object.entries(texts).map(([path, text]) => parse(path, text))

it('names an export that no other file uses', () => {
  const code = files({
    'shared/src/a.ts': 'export const used = 1\nexport const alone = 2\nexport type Passed = 3',
    'shared/src/b.ts': "import { used } from '@shared/a'\nconsole.log(used)",
    // Passing a name on is not using it.
    'shared/src/c.ts': "export * from './a'\nexport { used as other } from './a'",
  })
  expect(findUnused(code, code)).toEqual([
    'shared/src/a.ts:2 exports alone, which no other file uses',
    'shared/src/a.ts:3 exports Passed, which no other file uses',
  ])
  const user = parse('mobile/src/d.ts', "import type { Passed } from '@shared/c'")
  expect(findUnused(code, [...code, user])).toEqual([
    'shared/src/a.ts:2 exports alone, which no other file uses',
  ])
})

it('names a method that nothing calls', () => {
  const code = files({ 'mobile/src/a.ts': 'class A { go() {} stop() {} }\nnew A().go()' })
  expect(findUnusedMembers(code, code)).toEqual(['mobile/src/a.ts:1 has stop, which nothing uses'])
  // The class above it calls it.
  const part = files({ 'mobile/src/b.ts': 'class B extends A { override draw() {} }\nnew B()' })
  expect(findUnusedMembers(part, part)).toEqual([])
})

it('names the same code in two files, but not the same picture on two systems', () => {
  const sum = 'const sum = (a: number, b: number) => a + b * 2'
  const page = 'const page = () => <Box><Text>{sum(1, 2)}</Text><Text>One</Text></Box>'
  const both = files({
    'desktop/src/a.tsx': `${sum}\n${page}`,
    'mobile/src/b.tsx': `\n${sum}\n${page}`,
  })
  expect(findDoubles(both, 15)).toEqual([
    'mobile/src/b.tsx:2 has 24 words in a row that are also at desktop/src/a.tsx:1',
  ])
  expect(findDoubles(both, 40)).toEqual([])
})

it('names a request that nothing sends, and a function that no screen calls', () => {
  const messages = files({
    'shared/src/messages/a.ts': "export const all = { 'list:get': {}, 'list:clear': {}, note: {} }",
  })
  const client = parse(
    'shared/src/client.ts',
    "const c = { getList: () => ask('list:get'), copy: 1 }",
  )
  const screens = files({ 'mobile/src/a.ts': 'grabmux.getList()\nother.copy()' })
  expect(findUnsent(messages, client, screens)).toEqual([
    'shared/src/messages/a.ts:1 has the request list:clear, which shared/src/client.ts does not send',
    'shared/src/client.ts:1 offers copy, which no screen uses',
  ])
  // The name can be chosen while the app runs.
  const chooses = files({ 'shared/src/ui/b.ts': "grabmux['copy'](); grabmux.getList()" })
  expect(findUnsent(messages.slice(1), client, chooses)).toEqual([])
})
