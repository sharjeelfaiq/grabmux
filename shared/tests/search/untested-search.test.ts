import { expect, it } from 'vitest'
import { findUntested } from '../../src/ui/search/untested-search'
import names from '../../src/facts/sites/untested-sites.json'

it('finds an untested site by its name, however it is written', () => {
  expect(findUntested('9 GAG')).toEqual({ names: ['9gag'], note: 'Not tested with Grabmux.' })
  expect(findUntested('archive.org')!.names).toEqual(['archive.org'])
  // The name that begins with the words comes before one that only has them in it.
  expect(findUntested('ted')!.names[0]).toMatch(/^Ted/)
  expect(findUntested('  ')).toBeNull()
})

it('shows only some of many, and says so', () => {
  const { names: found, note } = findUntested('a')!
  expect(found).toHaveLength(20)
  expect(note).toMatch(/^Not tested with Grabmux\. \d+ more have these letters in their name\.$/)
})

it('says what to do when there is none, and does not call a tested site untested', () => {
  for (const words of ['no such site', 'YouTube', 'TikTok', 'twitter', 'Mixcloud']) {
    const { names: found, note } = findUntested(words)!
    expect(found).toEqual([])
    expect(note).toContain('paste its link')
  }
})

it('has no sites for adults', () => {
  expect(names.length).toBeGreaterThan(500)
  expect(names.filter((name) => /porn|xxx|xnxx|hamster|xvideos|redgifs/i.test(name))).toEqual([])
})
