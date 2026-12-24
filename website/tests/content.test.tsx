import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { FAILURES } from '@app/failures'
import { Notes } from '@/components/notes'
import { ANSWERS } from '@/content/problems'
import { FEEDBACK_PAGE, PROJECT } from '@/lib/site'

test('has an answer for each message of the app, and for nothing else', () => {
  expect(Object.keys(ANSWERS).sort()).toEqual(Object.keys(FAILURES).sort())
  for (const { steps, meaning } of Object.values(ANSWERS)) {
    expect(steps.length).toBeGreaterThan(0)
    expect(meaning).not.toBe('')
  }
})

test('never promises to avoid the bot check', () => {
  const text = JSON.stringify(ANSWERS['bot-check'])
  expect(text).toContain('Grabmux cannot prevent it')
  expect(text).toContain('It does not always get past the check')
  expect(text).toContain('may ban an account')
})

test("takes the project's address from the app", () => {
  expect(PROJECT).toBe('https://github.com/sharjeelfaiq/grabmux')
  expect(FEEDBACK_PAGE.startsWith(PROJECT)).toBe(true)
})

test('shows release notes as text and runs nothing in them', () => {
  const text = '- **Bold** and `code`\n- <script>alert(1)</script>\n\n[x](javascript:alert(1))'
  expect(renderToStaticMarkup(<Notes text={text} />)).toBe(
    '<ul class="list-disc space-y-1.5 pl-5 marker:text-muted-foreground">' +
      '<li><strong class="font-semibold">Bold</strong> and <code>code</code></li>' +
      '<li>&lt;script&gt;alert(1)&lt;/script&gt;</li></ul><p>[x](javascript:alert(1))</p>',
  )
})
