import { expect, test } from 'vitest'
import { textMark } from '@/lib/page-text'

const page = (inside: string, around = '') =>
  `<body>${around}<main id="content" class="a">${inside}</main>${around}</body>`

test('notices a changed text, and nothing else', () => {
  const mark = textMark(page('<h1>Help</h1><p>Press Download.</p>'))
  expect(textMark(page('<h1>Help</h1><p>Press Save.</p>'))).not.toBe(mark)
  for (const same of [
    page('<h1 class="big">Help</h1>\n  <p>Press Download.</p>'),
    page('<h1>Help</h1><p>Press Download.</p>', '<p>A new line in the footer</p>'),
    page('<nav><a href="/help">Back</a></nav><h1>Help</h1><p>Press Download.</p>'),
    page('<h1>Help</h1><p data-old-result="true">It is old.</p><p>Press Download.</p>'),
  ])
    expect(textMark(same)).toBe(mark)
})
