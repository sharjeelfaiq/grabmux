import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const folder = join(import.meta.dirname, '../../../src/renderer/src')

/** What an underlined word leads to there. */
const LEADS_TO = {
  'ui/button.tsx': 'Its kind "link"',
  'pages/about-page.tsx': 'The browser',
  'features/saved/saved-files.tsx': 'The video, on the page for watching',
  'features/text/text-matches.tsx': 'The place in the video, on the page for watching',
  'features/text/video-text.tsx': 'The place in the video, on the page for watching',
}

it('underlines only what leads to a page or to the browser', () => {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file.endsWith('.tsx'))
    .filter((file) => /\bunderline\b|variant="link"/.test(readFileSync(join(folder, file), 'utf8')))
  expect(files.sort()).toEqual(Object.keys(LEADS_TO).sort())
})
