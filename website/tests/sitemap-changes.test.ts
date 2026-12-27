import { expect, test } from 'vitest'
import { INDEX_NOW_KEY } from '@/lib/index-now'
import { changedPages } from '@/lib/sitemap-changes'

const sitemap = (pages: Record<string, string>) =>
  `<urlset>${Object.entries(pages)
    .map(
      ([path, day]) => `<url>\n<loc>https://a.b/${path}</loc>\n<lastmod>${day}</lastmod>\n</url>`,
    )
    .join('\n')}</urlset>`

test('names only the pages that are new, changed or gone', () => {
  const before = sitemap({ same: '2026-12-24', changed: '2026-12-24', gone: '2026-12-24' })
  const now = sitemap({ same: '2026-12-24', changed: '2026-12-27', new: '2026-12-27' })
  expect(changedPages(before, now)).toEqual(
    ['changed', 'new', 'gone'].map((path) => `https://a.b/${path}`),
  )
  expect(changedPages(now, now)).toEqual([])
  expect(changedPages('', now)).toHaveLength(3)
  // An error page in place of the sitemap must not look like a website without pages.
  expect(() => changedPages(before, '<html></html>')).toThrow('empty')
})

test('has a key that IndexNow accepts', () => {
  expect(INDEX_NOW_KEY).toMatch(/^[0-9a-f]{32}$/)
})
