import { expect, it } from 'vitest'
import { parse } from '../scripts/code-rules'
import { featuresIn, findCircles, findFull, findPast, findUnknown } from '../scripts/folder-rules'

const UI = 'shared/src/ui'
const files = (texts: Record<string, string>) =>
  Object.entries(texts).map(([path, text]) => parse(path, text))
const takes = (path: string, name = 'one') => `import { ${name} } from '@shared/ui/${path}'`

it('lets a feature use another one only through the files that are open', () => {
  const code = files({
    [`${UI}/queue/store.ts`]: '',
    [`${UI}/queue/order.ts`]: '',
    [`${UI}/video/choices.ts`]: takes('queue/store'),
    // A page puts features together, and a feature may use all of its own folder.
    'mobile/src/pages/home-page.tsx': takes('queue/order'),
    'mobile/src/features/queue/list.tsx': takes('queue/order'),
  })
  const open = { [UI]: { queue: ['store'] } }
  expect(findPast(code, open)).toEqual([])
  const past = parse('desktop/src/renderer/src/features/video/panel.tsx', takes('queue/order'))
  expect(findPast([...code, past], open)).toEqual([
    'desktop/src/renderer/src/features/video/panel.tsx imports order of shared/src/ui/queue. ' +
      'Others may use store, see shared/scripts/features.ts',
  ])
  expect(findPast(code, { [UI]: { queue: ['store', 'order'] } })).toEqual([
    'shared/scripts/features.ts opens shared/src/ui/queue/order, which no other feature uses',
  ])
})

it('keeps features out of ui and common', () => {
  const code = files({
    [`${UI}/queue/store.ts`]: '',
    [`${UI}/common/words.ts`]: '',
    'shared/src/facts/sites/sites.ts': '',
    'mobile/src/ui/button.tsx': `${takes('common/words')}\nimport { a } from '@shared/facts/sites/sites'`,
  })
  expect(findPast(code, {})).toEqual([])
  const past = files({
    'mobile/src/ui/row.tsx': takes('queue/store'),
    [`${UI}/common/undo.ts`]: takes('queue/store', 'type One'),
  })
  expect(findPast([...code, ...past], {})).toEqual([
    'mobile/src/ui/row.tsx imports queue/store, but ui and common know no feature',
    'shared/src/ui/common/undo.ts imports queue/store, but ui and common know no feature',
  ])
})

it('names features that need each other, but not for their types', () => {
  const [queue, video, saved] = ['queue/store', 'video/choices', 'saved/list']
  const line = files({
    [`${UI}/${queue}.ts`]: takes(video),
    [`${UI}/${video}.ts`]: takes(saved),
    [`${UI}/${saved}.ts`]: `${takes(queue, 'type One')}\nimport type { Two } from '@shared/ui/${queue}'`,
  })
  expect(findCircles(line, [])).toEqual([])
  const round = [...line.slice(0, 2), parse(`${UI}/${saved}.ts`, takes(queue))]
  expect(findCircles(round, [])).toEqual([
    'shared/src/ui has a circle: queue > video > saved > queue. It begins in shared/src/ui/queue/store.ts',
  ])
  const circle = { place: UI, from: 'saved', to: 'queue', why: 'An example.' }
  expect(findCircles(round, [circle])).toEqual([])
  expect(findCircles(line, [circle])).toEqual([
    'shared/scripts/features.ts lists the circle saved > queue in shared/src/ui, which is gone',
  ])
})

it('knows every folder of a feature from the page about the code', () => {
  const page =
    '## The map\n\n| `ui` | x |\n\n## The features\n\n| `queue`   | x |\n| `sign-in` | x |\n'
  const features = featuresIn(page)
  expect(features).toEqual(['queue', 'sign-in'])
  const known = [`${UI}/queue/store.ts`, `${UI}/common/words.ts`, `${UI}/home.ts`]
  expect(findUnknown([...known, 'mobile/src/features/sign-in/a.tsx'], features)).toEqual([])
  const wrong = ['mobile/src/features/signin/a.tsx', 'desktop/tests/unit/signin/a.test.ts']
  expect(findUnknown([...known, ...wrong], features)).toEqual([
    'mobile/src/features/signin is not in the table of features in docs/code.md',
    'desktop/tests/unit/signin is not in the table of features in docs/code.md',
  ])
})

it('names a folder with too many files side by side', () => {
  const paths = ['a/1.ts', 'a/2.ts', 'a/b/3.ts', 'a/b/4.ts', 'a/b/5.ts']
  expect(findFull(paths, 3)).toEqual([])
  expect(findFull(paths, 2)).toEqual(['a/b has 3 files side by side, more than 2'])
})
