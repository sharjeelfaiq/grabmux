import { expect, it } from 'vitest'
import type { Page } from '@shared/ui/app/app-store'
import { depthOf, wayFrom } from '@shared/ui/common/way'

it.each<[Page, Page, string | undefined]>([
  ['home', 'settings', 'deeper'],
  ['settings', 'about', 'deeper'],
  ['about', 'settings', 'back'],
  // A link that another program sends opens the first page from everywhere.
  ['sites', 'home', 'back'],
  ['sites', 'about', undefined],
])('from %s to %s goes %s', (before, now, way) => {
  expect(wayFrom(depthOf(before), depthOf(now))).toBe(way)
})
